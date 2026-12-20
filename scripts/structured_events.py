"""
Read events straight from the schema.org "Event" data that ticketing sites
embed in their pages (<script type="application/ld+json">). This is the same
markup Google uses for its event results, so it's exact: official title,
start time, venue, price and the official poster — with no AI needed.

Used by daily_event_sync.py before falling back to Gemini.
"""

import json
import re
from datetime import datetime, timedelta, timezone

EAT = timezone(timedelta(hours=3))  # Kenya time

# JavaScript run in the page: returns the text of every JSON-LD block.
JSONLD_JS = """() => Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .map(s => s.textContent || '').filter(t => t.length > 20).slice(0, 40)"""


def _as_list(x):
    if x is None:
        return []
    return x if isinstance(x, list) else [x]


def _types(node) -> list[str]:
    return [str(t) for t in _as_list(node.get("@type"))] if isinstance(node, dict) else []


def _is_event(node) -> bool:
    # Event, MusicEvent, SportsEvent, Festival, TheaterEvent, ComedyEvent...
    return any(t == "Event" or t.endswith("Event") or t == "Festival" for t in _types(node))


def find_event_nodes(data) -> list[dict]:
    """Walk any JSON-LD structure (arrays, @graph, ItemList...) for Events."""
    out: list[dict] = []
    stack = [data]
    seen = 0
    while stack and seen < 2000:
        seen += 1
        node = stack.pop()
        if isinstance(node, list):
            stack.extend(node)
        elif isinstance(node, dict):
            if _is_event(node):
                out.append(node)
                continue
            for key in ("@graph", "itemListElement", "item", "mainEntity", "subEvent", "event", "events"):
                if key in node:
                    stack.append(node[key])
    return out


def parse_jsonld_blocks(blocks: list[str]) -> list[dict]:
    events = []
    for raw in blocks or []:
        try:
            data = json.loads(raw.strip())
        except (json.JSONDecodeError, ValueError):
            # Some sites put several objects or stray characters in one block.
            try:
                data = json.loads(re.sub(r"[\x00-\x1f]", " ", raw.strip()))
            except Exception:
                continue
        events.extend(find_event_nodes(data))
    return events


def _text(v) -> str:
    if v is None:
        return ""
    if isinstance(v, dict):
        return _text(v.get("name") or v.get("@value") or "")
    if isinstance(v, list):
        return _text(v[0]) if v else ""
    return re.sub(r"\s+", " ", str(v)).strip()


def _image(v) -> str | None:
    for item in _as_list(v):
        if isinstance(item, str) and item.startswith("http"):
            return item
        if isinstance(item, dict):
            url = item.get("url") or item.get("contentUrl")
            if isinstance(url, str) and url.startswith("http"):
                return url
    return None


def _location(v) -> str:
    parts: list[str] = []
    for place in _as_list(v):
        if isinstance(place, str):
            parts.append(place)
            continue
        if not isinstance(place, dict):
            continue
        if "VirtualLocation" in _types(place):
            continue
        name = _text(place.get("name"))
        addr = place.get("address")
        if isinstance(addr, dict):
            bits = [addr.get("streetAddress"), addr.get("addressLocality"), addr.get("addressRegion")]
            addr_text = ", ".join(_text(b) for b in bits if _text(b))
            country = _text(addr.get("addressCountry"))
        else:
            addr_text, country = _text(addr), ""
        line = ", ".join(x for x in [name, addr_text] if x)
        # Keep the country only when it isn't Kenya (so foreign events get filtered out).
        if country and country.upper() not in ("KE", "KENYA", "KEN"):
            line = f"{line}, {country}" if line else country
        if line:
            parts.append(line)
    loc = parts[0] if parts else ""
    # Remove repeated pieces like "Nairobi, Nairobi".
    seen, clean = set(), []
    for piece in [p.strip() for p in loc.split(",")]:
        if piece and piece.lower() not in seen:
            seen.add(piece.lower())
            clean.append(piece)
    return ", ".join(clean)


def _price(offers) -> str:
    prices: list[float] = []
    currency = ""
    free = False
    for o in _as_list(offers):
        if not isinstance(o, dict):
            continue
        currency = currency or _text(o.get("priceCurrency"))
        for key in ("price", "lowPrice", "highPrice"):
            val = o.get(key)
            if val is None or val == "":
                continue
            try:
                num = float(str(val).replace(",", ""))
            except ValueError:
                if "free" in str(val).lower():
                    free = True
                continue
            prices.append(num)
        if str(o.get("isAccessibleForFree", "")).lower() == "true":
            free = True
    if prices:
        low = min(prices)
        if low == 0 and max(prices) == 0:
            return "Free"
        low = min(p for p in prices if p > 0) if any(p > 0 for p in prices) else 0
        cur = currency.upper() or "KES"
        return f"{cur} {int(low):,}" if cur != "KES" else f"KES {int(low):,}"
    return "Free" if free else "TBD"


def _start(v) -> tuple[str | None, str | None]:
    """ISO start → (YYYY-MM-DD, '7:00 PM') in Kenyan time."""
    s = _text(v)
    if not s:
        return None, None
    try:
        dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
    except ValueError:
        m = re.match(r"(\d{4}-\d{2}-\d{2})", s)
        return (m.group(1), None) if m else (None, None)
    if "T" not in s:
        return dt.date().isoformat(), None
    if dt.tzinfo is not None:
        dt = dt.astimezone(EAT)
    time_str = dt.strftime("%I:%M %p").lstrip("0")
    return dt.date().isoformat(), time_str


CATEGORY_KEYWORDS = [
    ("Movies", r"\b(movie|film|cinema|screening)\b"),
    ("Comedy", r"\b(comedy|comedian|stand[- ]?up|laugh)\b"),
    ("Sports", r"\b(match|vs\.?|fc\b|league|marathon|run\b|race|rugby|football|basketball|tournament|cycling|golf|sevens)\b"),
    ("Tech", r"\b(hackathon|tech|developer|ai\b|startup|coding|blockchain|web3|devfest|meetup)\b"),
    ("Food", r"\b(food|brunch|dinner|wine|tasting|chef|cook|bbq|nyama choma|festival of food)\b"),
    ("Art", r"\b(art|exhibition|gallery|theatre|theater|poetry|fashion|culture|cultural|dance)\b"),
    ("Education", r"\b(workshop|training|class|masterclass|seminar|conference|summit|course|fair)\b"),
    ("Travel", r"\b(tour|trip|safari|getaway|excursion|roadtrip|hike|camping)\b"),
    ("Family", r"\b(kids|family|children)\b"),
    ("Music", r"\b(concert|live|dj|music|festival|party|band|gig|amapiano|afrobeat|gospel|reggae|rhumba|worship)\b"),
]


def guess_category(text: str) -> str:
    t = (text or "").lower()
    for cat, pattern in CATEGORY_KEYWORDS:
        if re.search(pattern, t):
            return cat
    return "Other"


def to_scraper_event(node: dict, source: str, page_url: str | None = None) -> dict | None:
    """schema.org Event → the dict shape the scraper already uses."""
    name = _text(node.get("name"))
    date, time_str = _start(node.get("startDate"))
    if not name or not date:
        return None
    status = _text(node.get("eventStatus")).lower()
    if "cancel" in status or "postpone" in status:
        return None
    if "OnlineEventAttendanceMode" in _text(node.get("eventAttendanceMode")) and not node.get("location"):
        return None
    location = _location(node.get("location"))
    description = _text(node.get("description"))[:600]
    url = _text(node.get("url")) or page_url
    offers = node.get("offers")
    offer_url = next((o.get("url") for o in _as_list(offers) if isinstance(o, dict) and o.get("url")), None)
    end_date, end_time = _start(node.get("endDate"))
    ends = {"end_date": end_date, "end_time": end_time} if end_date and end_date >= date and (end_date > date or end_time) else {}
    return {
        **ends,
        "name": name[:200],
        "date": date,
        "time": time_str,
        "location": location or "",
        "cost": _price(offers),
        "description": description,
        "category": guess_category(f"{name} {description}"),
        "ticket_url": offer_url or url,
        "image_url": _image(node.get("image")),
        "source": f"{source} (structured data)",
        "status": "confirmed",
        "structured": True,
    }
