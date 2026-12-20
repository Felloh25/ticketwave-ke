"""Make sure every live event shows its own real poster.

For each approved, upcoming event:
  1. Poster still linked to another website (Instagram, AllEvents, a
     university site...)? Download it and keep a permanent copy in our
     storage, because those links expire or get blocked.
  2. Poster missing, broken, a profile picture or a tiny logo? Go back to the
     event's own page (its ticket link) and take the poster from there:
     the page's share image (og:image / twitter:image) or its schema.org
     Event "image".
  3. Still nothing? List it at the end so it can be fixed in Admin
     (Admin -> Events -> "Missing poster" -> Add poster).

Safe to run any time; runs after the daily scrape.
"""
import json
import os
import re
import sys
import time
from html import unescape
from urllib.parse import urljoin

import requests
from supabase import create_client

from daily_event_sync import store_poster
from datetime import date, datetime, timedelta

MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}


def _day(text: str | None, today: date) -> date | None:
    """'Sat, Jan 09 - 7:00 PM' / 'Sat, Dec 26, 2026 - 4:00 PM' -> date."""
    m = re.search(r"([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:,\s*(\d{4}))?", text or "")
    if not m or m.group(1).lower() not in MONTHS:
        return None
    month, day = MONTHS[m.group(1).lower()], int(m.group(2))
    year = int(m.group(3)) if m.group(3) else today.year
    try:
        d = date(year, month, day)
    except ValueError:
        return None
    if not m.group(3) and d < today - timedelta(days=180):
        d = date(year + 1, month, day)
    return d


def is_upcoming_display(start: str, end: str | None) -> bool:
    today = datetime.utcnow().date()
    last = _day(end, today) or _day(start, today)
    return last is None or last >= today

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"}
AVATAR = re.compile(r"googleusercontent\.com/a/|gravatar\.com|/avatar|default[-_]?(event|image)|placeholder|blank[-_]?event|example\.(com|org)", re.I)


def ours(url: str | None, base: str) -> bool:
    return bool(url) and url.startswith(base + "/storage/v1/object/public/")


def page_poster(page_url: str) -> str | None:
    """The poster an event page itself advertises."""
    try:
        r = requests.get(page_url, headers=UA, timeout=20)
        if r.status_code != 200 or "html" not in r.headers.get("Content-Type", ""):
            return None
        html = r.text
    except Exception:
        return None
    # schema.org Event image first: it's the organiser's own poster
    for block in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', html, re.S | re.I):
        try:
            data = json.loads(block.strip())
        except Exception:
            continue
        nodes = data if isinstance(data, list) else data.get("@graph", [data]) if isinstance(data, dict) else []
        for n in nodes:
            if isinstance(n, dict) and "Event" in str(n.get("@type", "")):
                img = n.get("image")
                if isinstance(img, list):
                    img = img[0] if img else None
                if isinstance(img, dict):
                    img = img.get("url")
                if isinstance(img, str) and img.startswith("http"):
                    return img
    for prop in ("og:image:secure_url", "og:image", "twitter:image", "twitter:image:src"):
        m = re.search(
            r'<meta[^>]+(?:property|name)=["\']' + re.escape(prop) + r'["\'][^>]+content=["\']([^"\']+)["\']', html, re.I
        ) or re.search(
            r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+(?:property|name)=["\']' + re.escape(prop) + r'["\']', html, re.I
        )
        if m:
            return urljoin(page_url, unescape(m.group(1)))
    return None


def main() -> int:
    base = os.environ["NEXT_PUBLIC_SUPABASE_URL"].strip().rstrip("/")
    db = create_client(base, os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip())
    rows = (
        db.table("events")
        .select("id, title, date, end_date, image_url, ticket_url")
        .eq("status", "approved")
        .execute()
        .data
        or []
    )
    rows = [r for r in rows if is_upcoming_display(r["date"], r.get("end_date"))]
    print(f"Checking posters of {len(rows)} upcoming events")

    copied = refetched = 0
    missing: list[str] = []
    for r in rows:
        url = r.get("image_url") or ""
        if ours(url, base) and not AVATAR.search(url):
            continue
        new_url = None
        # 1. Keep a permanent copy of a good poster linked elsewhere
        if url and not AVATAR.search(url):
            got, why = store_poster(db, url)
            if got and ours(got, base):
                new_url, copied = got, copied + 1
        # 2. Fetch the poster again from the event's own page
        if not new_url and r.get("ticket_url", "") and str(r["ticket_url"]).startswith("http"):
            found = page_poster(r["ticket_url"])
            if found and not AVATAR.search(found):
                got, why = store_poster(db, found)
                if got and ours(got, base):
                    new_url, refetched = got, refetched + 1
            time.sleep(0.5)
        if new_url:
            db.table("events").update({"image_url": new_url}).eq("id", r["id"]).execute()
            print(f"  ✓ #{r['id']} {r['title'][:50]}")
        elif not ours(url, base) or AVATAR.search(url):
            missing.append(f"#{r['id']} {r['title'][:60]}")

    print(f"\nSaved {copied} posters, found {refetched} again from event pages.")
    if missing:
        print(f"{len(missing)} events still need a poster (Admin -> Events -> Missing poster):")
        for m in missing:
            print("  - " + m)
    return 0


if __name__ == "__main__":
    sys.exit(main())
