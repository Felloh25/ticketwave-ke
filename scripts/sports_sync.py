"""
TicketWave KE — sports sync.

Fills the `sports_matches` table with fixtures for the next two weeks and
results from the last week, for the football competitions most followed in
Kenya, from football-data.org (free tier).

Needs these environment variables (GitHub Actions secrets):
  FOOTBALL_DATA_TOKEN        free token from football-data.org/client/register
  NEXT_PUBLIC_SUPABASE_URL
  SUPABASE_SERVICE_ROLE_KEY

Football data provided by the Football-Data.org API.
"""

import os
import sys
import time
from datetime import datetime, timedelta, timezone

import requests
from dotenv import load_dotenv
from supabase import create_client

load_dotenv()

API = "https://api.football-data.org/v4"
# All on football-data.org's free tier.
COMPETITIONS = ["PL", "CL", "PD", "SA", "BL1", "FL1"]
DAYS_BACK = 7        # keep results this long
DAYS_AHEAD = 14      # show fixtures this far ahead
WINDOW = 10          # the API answers at most ~10 days per request
PAUSE = 6.5          # free tier: 10 requests a minute


def get_matches(code: str, date_from, date_to) -> list[dict]:
    r = requests.get(
        f"{API}/competitions/{code}/matches",
        params={"dateFrom": date_from.isoformat(), "dateTo": date_to.isoformat()},
        headers={"X-Auth-Token": os.environ["FOOTBALL_DATA_TOKEN"]},
        timeout=20,
    )
    if r.status_code == 429:
        time.sleep(61)
        return get_matches(code, date_from, date_to)
    r.raise_for_status()
    return r.json().get("matches", [])


def to_row(m: dict, now_iso: str) -> dict | None:
    home, away = m.get("homeTeam") or {}, m.get("awayTeam") or {}
    if not home.get("name") or not away.get("name"):
        return None  # e.g. knockout slots not decided yet
    comp = m.get("competition") or {}
    full = ((m.get("score") or {}).get("fullTime")) or {}
    return {
        "id": f"fd-{m['id']}",
        "competition": comp.get("name") or "",
        "competition_code": comp.get("code") or "",
        "competition_emblem": comp.get("emblem"),
        "home_team": home.get("shortName") or home["name"],
        "away_team": away.get("shortName") or away["name"],
        "home_crest": home.get("crest"),
        "away_crest": away.get("crest"),
        "kickoff_at": m["utcDate"],
        "status": m.get("status") or "SCHEDULED",
        "home_score": full.get("home"),
        "away_score": full.get("away"),
        "matchday": m.get("matchday"),
        "stage": m.get("stage"),
        "updated_at": now_iso,
    }


def main():
    for var in ("FOOTBALL_DATA_TOKEN", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"):
        if not os.getenv(var):
            print(f"{var} is not set — skipping sports sync.")
            return

    client = create_client(os.environ["NEXT_PUBLIC_SUPABASE_URL"], os.environ["SUPABASE_SERVICE_ROLE_KEY"])
    now = datetime.now(timezone.utc)
    today = now.date()
    now_iso = now.isoformat()

    # Split the range into windows the API accepts.
    windows = []
    start = today - timedelta(days=DAYS_BACK)
    end = today + timedelta(days=DAYS_AHEAD)
    while start <= end:
        stop = min(start + timedelta(days=WINDOW - 1), end)
        windows.append((start, stop))
        start = stop + timedelta(days=1)

    rows: dict[str, dict] = {}
    first = True
    for code in COMPETITIONS:
        for date_from, date_to in windows:
            if not first:
                time.sleep(PAUSE)
            first = False
            try:
                for m in get_matches(code, date_from, date_to):
                    row = to_row(m, now_iso)
                    if row:
                        rows[row["id"]] = row
            except requests.HTTPError as e:
                print(f"  {code} {date_from}..{date_to} failed: {e}")

    if not rows:
        print("No matches returned — leaving the table unchanged.")
        return

    client.table("sports_matches").upsert(list(rows.values()), on_conflict="id").execute()
    # Drop results older than the window we keep.
    cutoff = (now - timedelta(days=DAYS_BACK + 1)).isoformat()
    client.table("sports_matches").delete().lt("kickoff_at", cutoff).execute()
    finished = sum(1 for r in rows.values() if r["status"] == "FINISHED")
    print(f"Sports synced: {len(rows)} matches ({finished} results, {len(rows) - finished} upcoming).")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"Sports sync failed: {e}")
        sys.exit(1)
