"""
Events from Kenyan university websites.

Many universities run WordPress with "The Events Calendar" plugin, which
publishes every event in a machine-readable form — either its JSON API
(/wp-json/tribe/events/v1/events) or an iCalendar feed (/events/?ical=1).
Reading those is exact (official title, time, venue, poster) and needs no AI.
Universities without such a feed are left to the normal page reader.
"""

import html
import re
from datetime import datetime, timedelta, timezone

from structured_events import guess_category

EAT = timezone(timedelta(hours=3))

# (name, site, main town) — feeds are tried automatically on each site.
UNIVERSITIES = [
    ("Kenyatta University", "https://www.ku.ac.ke", "Nairobi"),
    ("JKUAT", "https://www.jkuat.ac.ke", "Juja"),
    ("Strathmore University", "https://strathmore.edu", "Nairobi"),
    ("University of Nairobi", "https://www.uonbi.ac.ke", "Nairobi"),
    ("USIU-Africa", "https://www.usiu.ac.ke", "Nairobi"),
    ("Daystar University", "https://www.daystar.ac.ke", "Nairobi"),
    ("KCA University", "https://www.kca.ac.ke", "Nairobi"),
    ("Technical University of Kenya", "https://www.tukenya.ac.ke", "Nairobi"),
    ("Mount Kenya University", "https://www.mku.ac.ke", "Thika"),
    ("Moi University", "https://www.mu.ac.ke", "Eldoret"),
    ("Egerton University", "https://www.egerton.ac.ke", "Njoro"),
    ("Maseno University", "https://www.maseno.ac.ke", "Kisumu"),
    ("MMUST", "https://www.mmust.ac.ke", "Kakamega"),
    ("DeKUT", "https://www.dkut.ac.ke", "Nyeri"),
    ("Technical University of Mombasa", "https://www.tum.ac.ke", "Mombasa"),
    ("Chuka University", "https://www.chuka.ac.ke", "Chuka"),
    ("Meru University", "https://www.must.ac.ke", "Meru"),
    ("Kisii University", "https://www.kisiiuniversity.ac.ke", "Kisii"),
]

# Things on university calendars that aren't events to go to.
NOT_AN_OUTING = re.compile(
    r"\b(call for (papers|abstracts|proposals|applications)|abstract submission|deadline|tender|"
    r"admission|registration of students|examinations?|exam timetable|reporting date|fees?|"
    r"seat label|memorial service|requiem|burial|council meeting|senate)\b",
    re.I,
)


def _clean(text: str, limit: int = 600) -> str:
    text = re.sub(r"<[^>]+>", " ", html.unescape(text or ""))
    return re.sub(r"\s+", " ", text).strip()[:limit]


def _time_label(dt: datetime) -> str | None:
    if dt.hour == 0 and dt.minute == 0:
        return None  # all-day
    return dt.strftime("%I:%M %p").lstrip("0")


def _event(name, start: datetime, venue, town, description, url, image, cost, uni, end: datetime | None = None) -> dict | None:
    if not name or NOT_AN_OUTING.search(name):
        return None
    location = ", ".join(x for x in [venue, town] if x) or uni
    if uni.lower() not in location.lower() and town and uni.split()[0].lower() not in location.lower():
        location = f"{location} ({uni})"
    ends = {}
    if end and end > start:
        if end.date() > start.date():
            ends = {"end_date": end.date().isoformat(), "end_time": _time_label(end)}
        elif _time_label(end):
            ends = {"end_date": end.date().isoformat(), "end_time": _time_label(end)}
    return {
        **ends,
        "name": name[:200],
        "date": start.date().isoformat(),
        "time": _time_label(start),
        "location": location,
        "cost": cost or "Free",
        "description": description,
        "category": "Education" if guess_category(f"{name} {description}") in ("Other", "Education") else guess_category(f"{name} {description}"),
        "ticket_url": url,
        "image_url": image,
        "source": f"{uni} (official calendar)",
        "status": "confirmed",
        "structured": True,
        # Plenty of campus events have no poster; the site shows its
        # Education card instead.
        "poster_optional": True,
        "city": town or "Kenya",
        "country": "Kenya",
    }


# ---- The Events Calendar JSON API -------------------------------------------

def parse_tribe_json(data: dict, uni: str, default_town: str) -> list[dict]:
    out = []
    for e in (data or {}).get("events", []) or []:
        try:
            start = datetime.strptime(e.get("start_date", ""), "%Y-%m-%d %H:%M:%S")
        except ValueError:
            continue
        try:
            end = datetime.strptime(e.get("end_date", ""), "%Y-%m-%d %H:%M:%S")
            if e.get("all_day"):
                end = end.replace(hour=0, minute=0, second=0)
        except ValueError:
            end = None
        venue = e.get("venue") if isinstance(e.get("venue"), dict) else {}
        image = e.get("image") if isinstance(e.get("image"), dict) else {}
        ev = _event(
            _clean(e.get("title", ""), 200),
            start,
            _clean(venue.get("venue", ""), 120),
            _clean(venue.get("city", ""), 60) or default_town,
            _clean(e.get("description", "") or e.get("excerpt", "")),
            e.get("url"),
            image.get("url") if str(image.get("url", "")).startswith("http") else None,
            _clean(e.get("cost", ""), 40) or "Free",
            uni,
            end,
        )
        if ev:
            out.append(ev)
    return out


# ---- iCalendar feed -----------------------------------------------------------

def _unfold(ics: str) -> list[str]:
    lines: list[str] = []
    for raw in ics.replace("\r\n", "\n").split("\n"):
        if raw.startswith((" ", "\t")) and lines:
            lines[-1] += raw[1:]
        else:
            lines.append(raw)
    return lines


def _ics_text(v: str) -> str:
    return v.replace("\\n", " ").replace("\\,", ",").replace("\\;", ";").replace("\\\\", "\\").strip()


def _ics_start(key: str, value: str) -> datetime | None:
    value = value.strip()
    try:
        if "VALUE=DATE" in key or re.fullmatch(r"\d{8}", value):
            return datetime.strptime(value[:8], "%Y%m%d")
        if value.endswith("Z"):
            return datetime.strptime(value, "%Y%m%dT%H%M%SZ").replace(tzinfo=timezone.utc).astimezone(EAT).replace(tzinfo=None)
        return datetime.strptime(value[:15], "%Y%m%dT%H%M%S")  # TZID=Africa/Nairobi → already local
    except ValueError:
        return None


def parse_ical(ics: str, uni: str, default_town: str) -> list[dict]:
    out, cur = [], None
    for line in _unfold(ics):
        if line == "BEGIN:VEVENT":
            cur = {}
        elif line == "END:VEVENT" and cur is not None:
            start = cur.get("start")
            if start:
                loc = cur.get("LOCATION", "")
                parts = [p.strip() for p in loc.split(",") if p.strip() and not re.fullmatch(r"\d+", p.strip())]
                venue = parts[0] if parts else ""
                town = next((p for p in parts[1:] if p.lower() != "kenya"), default_town)
                ev = _event(cur.get("SUMMARY", ""), start, venue, town, _clean(cur.get("DESCRIPTION", "")),
                            cur.get("URL"), cur.get("ATTACH"), "Free", uni, cur.get("end"))
                if ev:
                    out.append(ev)
            cur = None
        elif cur is not None and ":" in line:
            key, value = line.split(":", 1)
            name = key.split(";")[0]
            if name == "DTSTART":
                cur["start"] = _ics_start(key, value)
            elif name == "DTEND":
                end = _ics_start(key, value)
                # An all-day DTEND is the day *after* the last day.
                if end and ("VALUE=DATE" in key or re.fullmatch(r"\d{8}", value.strip())):
                    end = end - timedelta(days=1)
                cur["end"] = end
            elif name == "ATTACH" and value.startswith("http") and "image" in key.lower():
                cur["ATTACH"] = value.strip()
            elif name in ("SUMMARY", "LOCATION", "DESCRIPTION", "URL"):
                cur[name] = _ics_text(value)
    return out


# ---- Fetching ------------------------------------------------------------------

def fetch_university_events(robots_allows=lambda url: True, log=print) -> list[dict]:
    import requests
    headers = {"User-Agent": "Mozilla/5.0 (compatible; TicketWaveKE-events/1.0; +https://ticketwave-ke.vercel.app)"}
    today = datetime.now(EAT).date()
    found: list[dict] = []
    for uni, site, town in UNIVERSITIES:
        events: list[dict] = []
        how = ""
        api = f"{site}/wp-json/tribe/events/v1/events?start_date={today.isoformat()}&per_page=50"
        try:
            if robots_allows(api):
                r = requests.get(api, headers=headers, timeout=20)
                if r.status_code == 200 and r.headers.get("content-type", "").startswith("application/json"):
                    events, how = parse_tribe_json(r.json(), uni, town), "events API"
        except Exception:
            pass
        if not how:
            feed = f"{site}/events/?ical=1"
            try:
                if robots_allows(feed):
                    r = requests.get(feed, headers=headers, timeout=20)
                    if r.status_code == 200 and "BEGIN:VCALENDAR" in r.text[:500]:
                        events, how = parse_ical(r.text, uni, town), "calendar feed"
            except Exception:
                pass
        upcoming = [e for e in events if e["date"] >= today.isoformat()]
        log(f"  {uni}: {len(upcoming)} upcoming events" + (f" ({how})" if how else " (no events feed)"))
        found.extend(upcoming)
    return found
