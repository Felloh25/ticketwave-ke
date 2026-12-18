"""
TicketWave KE — daily movie sync.

Fills the `movies` table with films now showing and coming soon to cinemas,
with their official posters, from TMDB (themoviedb.org).

Needs these environment variables (GitHub Actions secrets):
  TMDB_API_KEY               free "API Key (v3)" from themoviedb.org/settings/api
  NEXT_PUBLIC_SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY

This product uses the TMDB API but is not endorsed or certified by TMDB.
"""

import os
import sys
from datetime import date, datetime, timezone

import requests
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

API = "https://api.themoviedb.org/3"
IMG = "https://image.tmdb.org/t/p"
# Kenyan cinemas mostly open the big international releases on the same
# dates as elsewhere; TMDB has little Kenya-specific data, so Kenya ("KE")
# is tried first and the international list fills the gaps.
REGIONS = ["KE", "US"]
MAX_PER_LIST = 24


def tmdb(path: str, **params) -> dict:
    params["api_key"] = os.environ["TMDB_API_KEY"]
    params.setdefault("language", "en-US")
    r = requests.get(f"{API}{path}", params=params, timeout=20)
    r.raise_for_status()
    return r.json()


def collect(list_name: str) -> list[dict]:
    """now_playing or upcoming, Kenya first, topped up from the US list."""
    seen: dict[int, dict] = {}
    for region in REGIONS:
        for page in (1, 2):
            try:
                data = tmdb(f"/movie/{list_name}", region=region, page=page)
            except requests.HTTPError as e:
                print(f"  TMDB {list_name} {region} p{page} failed: {e}")
                break
            for m in data.get("results", []):
                if m.get("poster_path") and m["id"] not in seen and not m.get("adult"):
                    seen[m["id"]] = m
            if len(seen) >= MAX_PER_LIST or page >= data.get("total_pages", 1):
                break
        if len(seen) >= MAX_PER_LIST:
            break
    movies = list(seen.values())
    movies.sort(key=lambda m: m.get("popularity", 0), reverse=True)
    return movies[:MAX_PER_LIST]


def trailer_for(movie_id: int) -> str | None:
    try:
        vids = tmdb(f"/movie/{movie_id}/videos").get("results", [])
    except requests.HTTPError:
        return None
    for want in ("Trailer", "Teaser"):
        for v in vids:
            if v.get("site") == "YouTube" and v.get("type") == want and v.get("key"):
                return f"https://www.youtube.com/watch?v={v['key']}"
    return None


def main():
    for var in ("TMDB_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"):
        if not os.getenv(var):
            print(f"{var} is not set — skipping movie sync.")
            return

    client = create_client(os.environ["NEXT_PUBLIC_SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
    genres = {g["id"]: g["name"] for g in tmdb("/genre/movie/list").get("genres", [])}
    today = date.today()
    run_started = datetime.now(timezone.utc).isoformat()

    now_showing = collect("now_playing")
    coming_soon = [
        m for m in collect("upcoming")
        if m.get("release_date") and m["release_date"] > today.isoformat()
    ]
    now_ids = {m["id"] for m in now_showing}
    coming_soon = [m for m in coming_soon if m["id"] not in now_ids]

    rows = []
    for status, movies in (("now_showing", now_showing), ("coming_soon", coming_soon)):
        for m in movies:
            rows.append({
                "tmdb_id": m["id"],
                "title": m.get("title") or m.get("original_title"),
                "overview": (m.get("overview") or "")[:600],
                "poster_url": f"{IMG}/w500{m['poster_path']}",
                "backdrop_url": f"{IMG}/w1280{m['backdrop_path']}" if m.get("backdrop_path") else None,
                "release_date": m.get("release_date") or None,
                "genres": [genres[g] for g in m.get("genre_ids", []) if g in genres],
                "rating": round(float(m.get("vote_average") or 0), 1) or None,
                "trailer_url": trailer_for(m["id"]),
                "status": status,
                "updated_at": run_started,
            })

    if not rows:
        print("No movies returned by TMDB — leaving the table unchanged.")
        return

    client.table("movies").upsert(rows, on_conflict="tmdb_id").execute()
    # Anything not in today's lists has left cinemas or been dropped.
    client.table("movies").delete().lt("updated_at", run_started).execute()
    print(f"Movies synced: {len(now_showing)} now showing, {len(coming_soon)} coming soon.")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"Movie sync failed: {e}")
        sys.exit(1)
