from google import genai
from google.genai import types
from dotenv import load_dotenv
from playwright.sync_api import sync_playwright
from structured_events import JSONLD_JS, parse_jsonld_blocks, to_scraper_event
from university_events import fetch_university_events
import os
import sys
import json
import time
from datetime import datetime, timedelta
import html
import re
import hashlib

# Fix Windows cp1252 terminal encoding issues with special characters
if sys.stdout.encoding and sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

load_dotenv()
client = genai.Client(api_key=os.getenv("GOOGLE_API_KEY"))

# Ordered by preference — falls back if quota exceeded or unavailable
MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash-lite-001", "gemini-2.0-flash-001"]


# ---------------------------------------------------------------------------
# Gemini helpers
# ---------------------------------------------------------------------------

# The free plan allows about 15 calls a minute; spacing calls ~4.5s apart
# stays under it instead of hitting the limit and waiting 15s each time.
_last_call = [0.0]


def _pace() -> None:
    gap = time.monotonic() - _last_call[0]
    if gap < 4.5:
        time.sleep(4.5 - gap)
    _last_call[0] = time.monotonic()


def generate(prompt: str) -> str:
    for model_id in MODELS:
        _pace()
        try:
            response = client.models.generate_content(
                model=model_id,
                contents=prompt,
                config=types.GenerateContentConfig(temperature=0.1),
            )
            return response.text
        except Exception as e:
            msg = str(e)
            if "429" in msg or "quota" in msg.lower():
                match = re.search(r"retry_delay\s*\{\s*seconds:\s*(\d+)", msg)
                wait = int(match.group(1)) + 2 if match else 15
                if re.search(r"per ?day|PerDay|daily", msg, re.I):
                    print(f"  Daily allowance used up on {model_id}, trying next model")
                    continue
                print(f"  Quota hit on {model_id}, waiting {wait}s...")
                time.sleep(wait)
                continue
            if "404" in msg or "not found" in msg.lower() or "not available" in msg.lower():
                print(f"  Model {model_id} unavailable, trying next...")
                continue
            raise
    raise RuntimeError("All Gemini models quota exceeded.")


# Search-grounded models (grounding only available on flash variants)
# flash-lite first: it has the biggest free allowance. (gemini-2.0-flash is
# retired, so it is no longer tried.)
SEARCH_MODELS = ["gemini-2.5-flash-lite", "gemini-2.5-flash"]

_SEARCH_EXHAUSTED = False


def generate_with_search(prompt: str) -> tuple[str, list[str]]:
    """Generate with Google Search grounding. Returns (text, source_urls).
    Never falls back to an answer without searching. Once the quota is used
    up, later calls in the same run fail straight away (no more waiting)."""
    global _SEARCH_EXHAUSTED
    if _SEARCH_EXHAUSTED:
        raise RuntimeError("All search models quota exceeded.")
    for model_id in SEARCH_MODELS:
        _pace()
        try:
            response = client.models.generate_content(
                model=model_id,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    tools=[types.Tool(google_search=types.GoogleSearch())],
                ),
            )
            # Extract grounding source URLs if present
            urls: list[str] = []
            try:
                chunks = response.candidates[0].grounding_metadata.grounding_chunks
                urls = [c.web.uri for c in chunks if c.web and c.web.uri]
            except Exception:
                pass
            return response.text, urls
        except Exception as e:
            msg = str(e)
            if "429" in msg or "quota" in msg.lower():
                # A used-up DAILY allowance won't come back by waiting.
                if re.search(r"per ?day|PerDay|daily", msg, re.I):
                    print(f"  Search daily allowance used up on {model_id}: {msg[:160]}")
                    continue
                match = re.search(r"retry_delay\s*\{\s*seconds:\s*(\d+)", msg) or re.search(r"retry in (\d+)", msg, re.I)
                wait = int(match.group(1)) + 2 if match else 15
                print(f"  Search per-minute limit on {model_id}, waiting {wait}s: {msg[:120]}")
                time.sleep(wait)
                try:
                    response = client.models.generate_content(
                        model=model_id,
                        contents=prompt,
                        config=types.GenerateContentConfig(
                            temperature=0.1,
                            tools=[types.Tool(google_search=types.GoogleSearch())],
                        ),
                    )
                    urls = []
                    try:
                        chunks = response.candidates[0].grounding_metadata.grounding_chunks
                        urls = [c.web.uri for c in chunks if c.web and c.web.uri]
                    except Exception:
                        pass
                    return response.text, urls
                except Exception as e2:
                    print(f"  Still limited on {model_id}: {str(e2)[:120]}")
                    continue
            if "billing" in msg.lower() or "not enabled" in msg.lower():
                print(f"  Search grounding requires billing — skipping")
                raise RuntimeError("billing_required")
            if "404" in msg or "not found" in msg.lower() or "not available" in msg.lower():
                continue
            raise
    _SEARCH_EXHAUSTED = True
    raise RuntimeError("All search models quota exceeded.")


# ---------------------------------------------------------------------------
# Sources
# ---------------------------------------------------------------------------

HASHTAGS: dict[str, list[str]] = {
    "nairobi": [
        "nairobievents", "nairobiparty", "nairobiweekend", "nairobilife",
        "nairobinightlife", "kenyaevents", "kenyaconcerts", "nairobifestivals",
        "blanketsandwine", "solfestafrica", "nairobifood", "nairobicomedy",
        "nairobigaming", "nairobitech", "nairobimusic",
    ],
    "mombasa": [
        "mombasaevents", "mombasanightlife", "mombasaweekend", "coastevents",
    ],
    "kisumu": ["kisumuevents", "kisumulife"],
    "nakuru": ["nakuruevents"],
    "eldoret": ["eldoretevents"],
    "machakos": ["machakosevents"],
    "thika": ["thikaevents", "jujaevents"],
    "nyeri": ["nyerievents"],
    "meru": ["meruevents"],
    "kakamega": ["kakamegaevents"],
    "kisii": ["kisiievents"],
    "naivasha": ["naivashaevents"],
    "nanyuki": ["nanyukievents"],
    "malindi": ["malindievents"],
    "diani": ["dianievents", "dianibeach"],
}

# Kenya-wide tags checked on every run, whatever the city.
KENYA_WIDE_HASHTAGS = [
    "kenyaevents", "eventsinkenya", "campuslifekenya", "kenyanightlife",
    "nairobimovienight", "kenyafestivals",
]


def _hashtag_sources(city_slug: str) -> list[tuple[str, str]]:
    """Build Instagram hashtag URLs for a city. TikTok removed — Felix's call,
    Instagram content is more reliably event-poster-driven."""
    tags = HASHTAGS.get(city_slug, []) + (KENYA_WIDE_HASHTAGS if city_slug == "nairobi" else [])
    sources: list[tuple[str, str]] = []
    for tag in tags:
        sources.append(
            (f"https://www.instagram.com/explore/tags/{tag}/", f"IG #{tag}")
        )
    return sources


def get_sources(city: str, country: str) -> list[tuple[str, str]]:
    city_slug = city.lower().replace(" ", "-")
    country_slug = country.lower().replace(" ", "-")

    sources = [
        (f"https://www.eventbrite.com/d/{country_slug}--{city_slug}/music/", "Eventbrite Music"),
        (f"https://www.eventbrite.com/d/{country_slug}--{city_slug}/nightlife/", "Eventbrite Nightlife"),
        (f"https://www.eventbrite.com/d/{country_slug}--{city_slug}/food-and-drink/", "Eventbrite Food & Drink"),
        (f"https://www.eventbrite.com/d/{country_slug}--{city_slug}/arts/", "Eventbrite Arts"),
        (f"https://allevents.in/{city_slug}/music", "AllEvents Music"),
        (f"https://allevents.in/{city_slug}/nightlife", "AllEvents Nightlife"),
        (f"https://allevents.in/{city_slug}/sports", "AllEvents Sports"),
        (f"https://www.meetup.com/find/?location=ke--{city.replace(' ', '%20')}&source=EVENTS", "Meetup"),
        (f"https://allevents.in/{city_slug}/parties", "AllEvents Parties"),
        (f"https://allevents.in/{city_slug}/festivals", "AllEvents Festivals"),
        ("https://devpost.com/hackathons?challenge_type=online,in-person", "Devpost Hackathons"),
    ]

    city_specific: dict[str, list[tuple[str, str]]] = {
        "nairobi": [
            ("https://www.happening.co.ke/", "Happening Kenya"),
            ("https://www.strathmore.edu/events/", "Strathmore University"),
            ("https://www.uonbi.ac.ke/events", "University of Nairobi"),
            ("https://www.kcau.ac.ke/events/", "KCA University"),
            ("https://allevents.in/nairobi/nightlife#rs", "AllEvents Nairobi Featured"),
            ("https://lu.ma/nairobi", "Luma Nairobi"),
            (f"https://www.eventbrite.com/d/{country_slug}--{city_slug}/events--this-weekend/", "Eventbrite This Weekend"),
        ],
        "mombasa": [
            ("https://www.happening.co.ke/mombasa", "Happening Mombasa"),
        ],
        "kisumu": [
            ("https://www.happening.co.ke/kisumu", "Happening Kisumu"),
        ],
        "nakuru": [
            ("https://www.happening.co.ke/nakuru", "Happening Nakuru"),
        ],
    }

    sources += city_specific.get(city_slug, [])
    # Instagram hashtag pages need a login now and always come back empty, so
    # they are no longer scraped (see _hashtag_sources if that changes).

    return sources


# ---------------------------------------------------------------------------
# Guards against AI-invented events
# ---------------------------------------------------------------------------

BLOCK_PAGE_MARKERS = [
    "access denied", "verify you are human", "are you a robot", "captcha", "unusual traffic",
    "enable javascript", "checking your browser", "attention required", "request blocked",
    "log in to continue", "sign up to see", "page not found",
]


def looks_blocked(text: str) -> bool:
    """Blocked / empty pages make the AI invent events, so never send them."""
    t = (text or "").strip().lower()
    if len(t) < 400:
        return True
    head = t[:1500]
    return any(m in head for m in BLOCK_PAGE_MARKERS)


_STOP = {"the", "a", "an", "and", "of", "at", "in", "on", "for", "with", "to", "from", "night", "live",
         "event", "events", "nairobi", "kenya", "mombasa", "kisumu", "2026", "2027", "edition", "season"}


def grounded_in_page(event: dict, page_text: str, links: list | None, images: list | None) -> dict | None:
    """Keep an AI-extracted event only if it is really on the page:
    its title words appear in the page text, and its image/ticket links are
    links that actually exist on the page (otherwise they're cleared)."""
    text = (page_text or "").lower()
    words = [w for w in re.findall(r"[a-z0-9]+", (event.get("name") or "").lower()) if w not in _STOP and len(w) > 2]
    if not words:
        return None
    found = sum(1 for w in words if w in text)
    if found / len(words) < 0.7:
        return None
    link_set = set(links or [])
    image_set = set(images or [])
    if event.get("ticket_url") and event["ticket_url"] not in link_set:
        event["ticket_url"] = None
    if event.get("image_url") and event["image_url"] not in image_set:
        event["image_url"] = None
    return event


# ---------------------------------------------------------------------------
# Structured event data, robots.txt and Kenya-wide ticketing sites
# ---------------------------------------------------------------------------

_ROBOTS_CACHE: dict[str, object] = {}


def robots_allows(url: str) -> bool:
    """Respect each site's robots.txt (cached per site)."""
    from urllib.parse import urlparse
    from urllib.robotparser import RobotFileParser
    import requests
    parts = urlparse(url)
    base = f"{parts.scheme}://{parts.netloc}"
    if base not in _ROBOTS_CACHE:
        rp = RobotFileParser()
        try:
            r = requests.get(base + "/robots.txt", timeout=10, headers={"User-Agent": "TicketWaveKE-bot"})
            rp.parse(r.text.splitlines() if r.status_code == 200 else [])
        except Exception:
            rp.parse([])
        _ROBOTS_CACHE[base] = rp
    try:
        return _ROBOTS_CACHE[base].can_fetch("*", url)  # type: ignore[attr-defined]
    except Exception:
        return True


def events_from_page(page, source: str, page_url: str) -> list[dict]:
    """schema.org Event data embedded in the page → scraper events."""
    try:
        blocks = page.evaluate(JSONLD_JS)
    except Exception:
        return []
    events = []
    for node in parse_jsonld_blocks(blocks):
        ev = to_scraper_event(node, source, page_url)
        if ev:
            events.append(ev)
    return events


# Kenyan ticketing platforms and official calendars, read once per run for the
# whole country. (listing page, name, pattern that event-page links match)
KENYA_TICKETING_SOURCES = [
    ("https://www.ticketsasa.com/events/listing/upcoming", "Ticketsasa", r"ticketsasa\.com/events/(?!listing/)[a-z0-9][a-z0-9-]{3,}/?$"),
    ("https://www.quicket.co.ke/events/kenya", "Quicket Kenya", r"quicket\.co\.ke/events/\d+-[a-z0-9-]+/?$"),
    ("https://madfun.com/events", "Madfun", r"madfun\.com/(event|events)/[A-Za-z0-9][A-Za-z0-9-]{3,}"),
    ("https://tikohub.com/events", "TikoHub", r"tikohub\.com/(event|events)/[A-Za-z0-9][A-Za-z0-9-]{3,}"),
    ("https://lu.ma/nairobi", "Luma Nairobi", r"lu\.ma/[A-Za-z0-9-]{4,}/?$"),
    ("https://www.eventbrite.com/d/kenya/events/", "Eventbrite Kenya", r"eventbrite\.[a-z.]+/e/[^/]+$"),
]
# (Mookh and the Kenya Tourism Board calendar have no per-event links to
# follow, so they're left out for now.)
MAX_EVENT_PAGES_PER_SITE = 30
# Never copy listings from competing event-listing sites.
EXCLUDED_DOMAINS = ("kenyabuzz.com",)


MAX_AI_PAGES_PER_SITE = 12


def read_single_event_page(page, source: str, url: str) -> dict | None:
    """For an event page with no built-in event data: read its title, poster
    (og:image) and text, and let the AI fill in date/venue/price — then keep
    it only if the result really matches the page."""
    try:
        text = page.evaluate("() => document.body.innerText") or ""
        meta = page.evaluate("""() => ({
            title: (document.querySelector('meta[property="og:title"]') || {}).content || document.title || '',
            image: (document.querySelector('meta[property="og:image"]') || {}).content || ''
        })""")
    except Exception:
        return None
    if looks_blocked(text):
        return None
    today = datetime.now().strftime("%Y-%m-%d")
    prompt = f"""This is ONE event page from a Kenyan ticketing site. Today is {today}.
Extract the event as a single JSON object with: name, date (YYYY-MM-DD), time (e.g. "7:00 PM" or null),
location (venue + town), cost (e.g. "KES 1,500", "Free" or "TBD"), description (1-2 sentences),
category (Music | Food | Art | Tech | Sports | Comedy | Movies | Travel | Family | Education | Other).
Use ONLY what is written on the page. If there is no date on the page, return {{}}.
Return JSON only.

Page title: {meta.get('title', '')}
Page text:
{text[:6000]}"""
    try:
        raw = generate(prompt).strip()
        raw = re.sub(r"^```(?:json)?", "", raw).rstrip("`").strip()
        ev = json.loads(raw)
    except Exception:
        return None
    if not isinstance(ev, dict) or not ev.get("name") or not ev.get("date"):
        return None
    image = meta.get("image") if str(meta.get("image", "")).startswith("http") else None
    ev = grounded_in_page(ev, text + " " + meta.get("title", ""), [url], [image] if image else [])
    if not ev:
        return None
    ev["ticket_url"] = url
    ev["image_url"] = image
    ev["source"] = source
    return ev


def scrape_kenya_ticketing() -> list[dict]:
    """Read every upcoming event from Kenyan ticketing sites and the official
    tourism calendar. Uses each event page's own schema.org data (official
    title, date, venue, price and poster) — no AI needed."""
    found: list[dict] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for listing_url, name, link_pattern in KENYA_TICKETING_SOURCES:
            if not robots_allows(listing_url):
                print(f"  {name}: skipped (robots.txt)")
                continue
            page = browser.new_page()
            try:
                page.goto(listing_url, timeout=60000)
                page.wait_for_timeout(4000)
                # Some listings carry full event data already.
                from_listing = events_from_page(page, name, listing_url)
                links = page.evaluate("() => Array.from(document.querySelectorAll('a[href]')).map(a => a.href)")
            except Exception as e:
                print(f"  {name}: listing failed ({str(e)[:60]})")
                page.close()
                continue
            page.close()

            event_links = []
            for href in links or []:
                href = href.split("#")[0].split("?")[0]
                if any(d in href for d in EXCLUDED_DOMAINS):
                    continue
                if re.search(link_pattern, href) and href not in event_links and href.rstrip("/") != listing_url.rstrip("/"):
                    event_links.append(href)
            event_links = event_links[:MAX_EVENT_PAGES_PER_SITE]
            if not event_links and not from_listing:
                print(f"  {name}: no event links found on the listing ({len(links or [])} links on the page — "
                      f"the site may be blocking automated visitors)")

            site_events = list(from_listing)
            ai_pages = 0
            for href in event_links:
                if not robots_allows(href):
                    continue
                ep = browser.new_page()
                try:
                    ep.goto(href, timeout=30000)
                    ep.wait_for_timeout(1500)
                    structured = events_from_page(ep, name, href)
                    if structured:
                        site_events.extend(structured)
                    elif ai_pages < MAX_AI_PAGES_PER_SITE:
                        ai_pages += 1
                        ev = read_single_event_page(ep, name, href)
                        if ev:
                            site_events.append(ev)
                except Exception:
                    pass
                finally:
                    ep.close()
                time.sleep(1)

            for ev in site_events:
                ev.setdefault("city", "Kenya")
                ev.setdefault("country", "Kenya")
                ev["scraped_at"] = datetime.now().isoformat()
            print(f"  {name}: {len(site_events)} events ({len(event_links)} event pages checked)")
            found.extend(site_events)
        browser.close()
    return found


# ---------------------------------------------------------------------------
# Scraper
# ---------------------------------------------------------------------------

class EventScraper:
    def __init__(self, city: str = "Nairobi", country: str = "Kenya"):
        self.city = city
        self.country = country
        self.today = datetime.now().date()
        self.current_date = self.today.strftime("%Y-%m-%d")
        self.end_date = (self.today + timedelta(days=90)).strftime("%Y-%m-%d")

    # Domains we trust enough to visit for detail enrichment
    ENRICH_DOMAINS = [
        "eventbrite.com", "allevents.in", "meetup.com", "lu.ma",
        "happening.co.ke", "devpost.com", "strathmore.edu", "uonbi.ac.ke",
        "kcau.ac.ke", "ticketsasa.com", "mookh.com",
    ]

    def scrape_all(self, enrich: bool = True) -> list[dict]:
        sources = get_sources(self.city, self.country)
        all_events: list[dict] = []

        # Phase 0 — Gemini Google Search grounding (runs before Playwright, no browser needed)
        print(f"\n  [Search] Gemini Google Search for {self.city} events...")
        try:
            search_events = self._search_events_via_gemini()
            all_events.extend(search_events)
            print(f"  -> {len(search_events)} events from Google Search")
        except RuntimeError as e:
            if "billing_required" in str(e):
                print(f"  -> Google Search grounding unavailable (billing not enabled)")
            else:
                print(f"  -> Google Search failed: {e}")
        except Exception as e:
            print(f"  -> Google Search failed: {e}")

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)

            # Phase 1 — scrape listing pages
            for url, name in sources:
                print(f"\n  Scraping {name}...")
                try:
                    events = self._scrape_source(browser, url, name)
                    all_events.extend(events)
                    print(f"  -> {len(events)} events" if events else "  -> 0 events")
                except Exception as e:
                    print(f"  -> Failed: {e}")
                time.sleep(2)

            # Deduplicate before enrichment
            all_events = self._deduplicate(all_events)

            # Phase 2 — only for primary cities (saves API cost on global runs)
            if enrich:
                enrichable = [e for e in all_events if self._is_enrichable(e.get("ticket_url", ""))]
                if enrichable:
                    print(f"\n  Enriching {len(enrichable)}/{len(all_events)} events with detail pages...")
                    for i, event in enumerate(all_events):
                        if self._is_enrichable(event.get("ticket_url", "")):
                            print(f"    [{i+1}] {event.get('name', '')[:55]}")
                            all_events[i] = self._enrich_event(browser, event)
                            time.sleep(1)
            else:
                print(f"\n  Skipping enrichment for {self.city} (non-primary city)")

            browser.close()

        return self._deduplicate(all_events)

    def _is_enrichable(self, url: str | None) -> bool:
        if not url:
            return False
        return any(d in url for d in self.ENRICH_DOMAINS)

    SOCIAL_DOMAINS = ["instagram.com", "twitter.com", "x.com"]

    def _is_social(self, url: str) -> bool:
        return any(d in url for d in self.SOCIAL_DOMAINS)

    def _search_events_via_gemini(self) -> list[dict]:
        """Use Gemini Google Search grounding to discover events. Requires billing."""
        months = f"{self.today.strftime('%B')} {(self.today + timedelta(days=31)).strftime('%B %Y')}"
        # Kept short on purpose: the free Google-search quota is small, and the
        # ticketing sites below now supply most events without any AI.
        queries = [
            f"upcoming events in {self.city} {self.country} {months} concerts parties festivals tickets",
            f"{self.city} things to do for young people campus events comedy movie night {months}",
        ]
        # One search per town: the free search quota only covers about a dozen
        # searches a day, so spread them across towns instead of spending two
        # on the big cities (which already get events from ticketing sites).
        queries = queries[:1]

        all_events: list[dict] = []
        seen_names: set = set()

        for query in queries:
            prompt = f"""
Search Google for real upcoming events in {self.city}, {self.country}, especially ones young people (18–35) would go to.
Today is {self.current_date}. Only include events between {self.current_date} and {self.end_date}.

Search query to use: "{query}"

For each event found, return a JSON object with:
- name: event title
- date: YYYY-MM-DD
- time: start time or null
- location: venue name and area in {self.city}
- cost: price in local currency of {self.country} e.g. "KES 1500", or "Free", or "TBD"
- description: one compelling sentence about the event
- category: Music | Gaming | Food | Art | Social | Tech | University | Sports | Nightlife | Comedy | Movies | Travel | Family | Education | Other
- vibe: Casual | Party | Educational | Networking | Creative | Active
- age_group: "18+" | "21+" | "All ages" | "Students"
- ticket_url: direct URL to buy tickets or RSVP, or null
- image_url: null
- status: "confirmed" | "tentative"
- organizer: organizer name or null

Only include PUBLIC events anyone can attend (no weddings, funerals, memorials, birthdays or other private gatherings). Only include events with at minimum a name and approximate date. Do NOT fabricate — only include what you find via search.
Return a JSON array only. No markdown. Return [] if none found.
"""
            try:
                raw, source_urls = generate_with_search(prompt)
                raw = raw.strip()
                raw = re.sub(r"^```(?:json)?", "", raw).rstrip("```").strip()
                if not raw or raw == "[]":
                    continue
                events = json.loads(raw)
                for event in events:
                    if not self._is_valid_date(event.get("date")):
                        continue
                    name_key = re.sub(r"\s+", " ", event.get("name", "")).strip().lower()
                    if name_key in seen_names:
                        continue
                    seen_names.add(name_key)
                    event["source"] = "Gemini Google Search"
                    event["city"] = self.city
                    event["country"] = self.country
                    event["scraped_at"] = datetime.now().isoformat()
                    event["vibe_score"] = self._vibe_score(event)
                    all_events.append(event)
                time.sleep(3)  # be gentle between search queries
            except RuntimeError:
                raise  # propagate billing_required up
            except json.JSONDecodeError:
                print(f"  Search JSON parse error for query: {query[:50]}")
            except Exception as e:
                print(f"  Search query failed: {e}")

        return all_events

    def _scrape_source(self, browser, url: str, site_name: str) -> list[dict]:
        page = browser.new_page()
        try:
            if self._is_social(url):
                return self._scrape_social(page, url, site_name)

            if not robots_allows(url):
                print(f"  Skipped {site_name}: not allowed by the site's robots.txt")
                return []
            page.goto(url, timeout=60000)
            page.wait_for_timeout(3000)

            # 1st choice: the site's own schema.org Event data (exact, no AI).
            structured = events_from_page(page, site_name, url)
            if structured:
                print(f"  (read {len(structured)} events from the page's event data, no AI used)")
                return structured

            text_content = page.evaluate("() => document.body.innerText")
            if looks_blocked(text_content):
                print(f"  {site_name}: page blocked or empty — skipped (not sent to AI)")
                return []
            links = page.evaluate("""() =>
                Array.from(document.querySelectorAll('a[href]'))
                    .map(a => a.href)
                    .filter(h => h.startsWith('http'))
                    .slice(0, 300)
            """)
            images = page.evaluate("""() =>
                Array.from(document.querySelectorAll('img[src]'))
                    .map(img => img.src || img.getAttribute('data-src') || '')
                    .filter(s => s.startsWith('http') && s.length > 30 &&
                                 !s.includes('logo') && !s.includes('icon') &&
                                 !s.includes('avatar') && !s.includes('pixel') &&
                                 !s.includes('tracking'))
                    .slice(0, 100)
            """)
            return self._extract_events(text_content, site_name, links=links, images=images)
        except Exception as e:
            print(f"  Error loading {site_name}: {e}")
            return []
        finally:
            page.close()

    def _scrape_social(self, page, url: str, site_name: str) -> list[dict]:
        """Render a social media hashtag page, scroll to load posts, extract events via Gemini."""
        try:
            page.goto(url, timeout=60000)
            page.wait_for_timeout(4000)

            # Dismiss cookie / login modals that block scrolling
            for sel in [
                'button:has-text("Accept")', 'button:has-text("Allow")',
                'button:has-text("Not now")', 'button:has-text("Close")',
                '[aria-label="Close"]', '[aria-label="Dismiss"]',
            ]:
                try:
                    btn = page.query_selector(sel)
                    if btn and btn.is_visible():
                        btn.click()
                        page.wait_for_timeout(800)
                except Exception:
                    pass

            # Scroll down a few times to trigger lazy-loaded posts
            for _ in range(4):
                page.evaluate("window.scrollBy(0, window.innerHeight)")
                page.wait_for_timeout(1500)

            text_content = page.evaluate("() => document.body.innerText")
            links = page.evaluate("""() =>
                Array.from(document.querySelectorAll('a[href]'))
                    .map(a => a.href)
                    .filter(h => h.startsWith('http'))
                    .slice(0, 300)
            """)
            images = page.evaluate("""() =>
                Array.from(document.querySelectorAll('img[src]'))
                    .map(img => img.src || img.getAttribute('data-src') || '')
                    .filter(s => s.startsWith('http') && s.length > 30 &&
                                 !s.includes('logo') && !s.includes('icon') &&
                                 !s.includes('avatar') && !s.includes('pixel') &&
                                 !s.includes('tracking'))
                    .slice(0, 100)
            """)

            if not text_content or len(text_content.strip()) < 100:
                print(f"  -> Social page returned too little text, skipping")
                return []

            return self._extract_social_events(text_content, site_name, links=links, images=images)

        except Exception as e:
            print(f"  Error loading social {site_name}: {e}")
            return []

    def _enrich_event(self, browser, event: dict) -> dict:
        """Visit the event's own page and replace listing-page data with accurate details."""
        url = event.get("ticket_url")
        page = browser.new_page()
        try:
            page.goto(url, timeout=30000)
            page.wait_for_timeout(2000)

            # The event's own schema.org data, if present, is the most accurate.
            structured = events_from_page(page, event.get("source", ""), url)
            if structured:
                best = structured[0]
                for key in ("name", "date", "time", "location", "cost", "description", "image_url", "ticket_url"):
                    if best.get(key) not in (None, "", "TBD"):
                        event[key] = best[key]
                if event.get("category") in (None, "", "Other"):
                    event["category"] = best.get("category")
                event["vibe_score"] = self._vibe_score(event)
                return event

            text_content = page.evaluate("() => document.body.innerText")

            # Get the event's specific og:image (unique poster)
            image_url: str | None = page.evaluate("""() => {
                const og = document.querySelector('meta[property="og:image"]');
                if (og && og.content && og.content.startsWith('http')) return og.content;
                const imgs = Array.from(document.querySelectorAll('img[src]'));
                const big = imgs.find(img =>
                    img.src.startsWith('http') &&
                    !img.src.includes('logo') && !img.src.includes('icon') &&
                    !img.src.includes('avatar') && !img.src.includes('profile') &&
                    (img.naturalWidth > 400 || img.width > 400)
                );
                return big ? big.src : null;
            }""")

            prompt = f"""
You are extracting complete, accurate event details for EventHive.
Today is {self.current_date}.

Extract ALL of the following from this event page. Be precise — users will rely on this to attend the event.

Return a single JSON object with:
- name: exact official event title
- date: YYYY-MM-DD (required)
- time: exact start time in 12-hour format e.g. "7:30 PM", or "Doors 6:30 PM | Show 8:00 PM" if both listed, or null
- end_time: end time if listed e.g. "11:00 PM", or null
- location: full venue name + street/area e.g. "Carnivore Restaurant, Langata Road, Nairobi"
- cost: ALL ticket tiers in local currency of {self.country}, e.g. "Early Bird: KES 1,500 | Regular: KES 2,500 | VIP: KES 5,000" or "Free" or "TBD"
- description: 2-3 compelling sentences — what happens, who performs/speaks, why attend
- highlights: list of 2-4 bullet strings — performers, speakers, activities, special features
- organizer: name of the organizer or promoter
- category: Music | Gaming | Food | Art | Social | Tech | University | Sports | Nightlife | Comedy | Movies | Travel | Family | Education | Other
- vibe: Casual | Party | Educational | Networking | Creative | Active
- age_group: "18+" | "21+" | "All ages" | "Students"
- ticket_url: the direct URL to buy tickets or RSVP (use "{url}" if this page is the ticket page)
- status: "confirmed" if date+venue+tickets are set, "tentative" if details may change, "to_be_confirmed" if still being announced

If a field is genuinely unknown, use null. Do NOT guess or fabricate details.
Return a single JSON object only. No markdown.

Event page content:
{text_content[:7000]}
"""
            raw = generate(prompt).strip()
            raw = re.sub(r"^```(?:json)?", "", raw).rstrip("```").strip()
            details = json.loads(raw)

            # Merge enriched data back — only overwrite if we got real values
            for key in ["name", "date", "time", "end_time", "location", "cost",
                        "description", "highlights", "organizer", "category",
                        "vibe", "age_group", "ticket_url", "status"]:
                val = details.get(key)
                if val is not None and val != "" and val != "TBD":
                    event[key] = val

            # Always prefer the detail-page image (unique poster vs shared listing thumbnail)
            if image_url:
                event["image_url"] = image_url

            # Recalculate vibe score with enriched data
            event["vibe_score"] = self._vibe_score(event)
            return event

        except Exception as e:
            print(f"    Enrich failed: {str(e)[:60]}")
            return event
        finally:
            page.close()

    def _extract_social_events(self, text_content: str, source: str, links: list = None, images: list = None) -> list[dict]:
        """Use a social-media-aware prompt to pull events from hashtag page content."""
        links_block = ""
        if links:
            links_block = "\nPOST LINKS (match events to their direct URL):\n" + "\n".join(links[:200])

        images_block = ""
        if images:
            images_block = "\nPOST IMAGES (match events to their poster/flyer image):\n" + "\n".join(images[:80])

        prompt = f"""
You are an event discovery agent for EventHive targeting 18–35 year-olds in {self.city}, {self.country}.
Today is {self.current_date}. Only extract events between {self.current_date} and {self.end_date}.

You are reading content scraped from a SOCIAL MEDIA hashtag page ({source}).
The content is a mix of captions, usernames, likes, comments, and post text.
Your job is to find REAL UPCOMING EVENTS being promoted in these posts.

Look for posts that mention:
- A specific event name (concert, party, festival, show, meetup, etc.)
- A date or day (e.g. "this Saturday", "April 12", "next weekend")
- A venue or location
- Ticket info, RSVP links, or "link in bio"

IGNORE: personal photos, memes, old recaps, ads for products, lifestyle posts with no event.

For each real event found, return a JSON object with:
- name: event title (from the post caption or flyer)
- date: YYYY-MM-DD (convert relative dates like "this Saturday" using today = {self.current_date})
- time: start time or null
- location: venue name and area in {self.city}
- cost: price in local currency of {self.country}, or "Free", or "TBD"
- description: one compelling sentence about the event
- category: Music | Gaming | Food | Art | Social | Tech | University | Sports | Nightlife | Comedy | Movies | Travel | Family | Education | Other
- vibe: Casual | Party | Educational | Networking | Creative | Active
- age_group: "18+" | "21+" | "All ages" | "Students"
- ticket_url: direct link to event/tickets from POST LINKS (not a profile URL). null if not found.
- image_url: event poster/flyer from POST IMAGES. null if none match.
- status: "confirmed" if date+venue are clear, "tentative" otherwise
- organizer: account name or promoter if visible

IMPORTANT:
- Focus on events young people (about 18–35: students, young professionals) would want to go to: concerts, parties, festivals, campus events, comedy, gaming, tech meetups, sports, food fests, movie nights, trips
- Only PUBLIC events that anyone can attend or book. Skip private/personal events: weddings, funerals, burials, memorials, birthdays, baby/bridal showers, dowry/ruracio, send-offs, class reunions, political rallies
- image_url must be the event's own poster/flyer, never a profile picture, avatar, logo or letter icon
- Only extract events with enough detail to be useful (at minimum: name + approximate date)
- Do NOT fabricate events — if a post is vague or not about an event, skip it
- Each image_url must be unique across events

Return a JSON array only. No markdown. Return [] if no events found.

Social media content from {source}:
{text_content[:6000]}
{links_block}
{images_block}
"""
        try:
            raw = generate(prompt).strip()
            raw = re.sub(r"^```(?:json)?", "", raw).rstrip("```").strip()

            if not raw or raw == "[]":
                return []

            events = json.loads(raw)
            result = []
            seen_images: set = set()
            for event in events:
                if not self._is_valid_date(event.get("date")):
                    continue
                event["source"] = source
                event["city"] = self.city
                event["country"] = self.country
                event["scraped_at"] = datetime.now().isoformat()
                event["vibe_score"] = self._vibe_score(event)
                img = event.get("image_url")
                if img:
                    if img in seen_images:
                        event["image_url"] = None
                    else:
                        seen_images.add(img)
                result.append(event)
            return result

        except json.JSONDecodeError:
            match = re.search(r"\[.*\]", raw, re.DOTALL)
            if match:
                try:
                    return json.loads(match.group())
                except Exception:
                    pass
            print(f"  JSON parse error from {source}")
            return []
        except Exception as e:
            print(f"  AI error from {source}: {e}")
            return []

    def _extract_events(self, text_content: str, source: str, links: list = None, images: list = None) -> list[dict]:
        links_block = ""
        if links:
            links_block = "\nPAGE LINKS (match each event to its specific URL for ticket_url):\n" + "\n".join(links[:200])

        images_block = ""
        if images:
            images_block = "\nPAGE IMAGES (match each event to its poster/thumbnail for image_url):\n" + "\n".join(images[:80])

        prompt = f"""
You are an event curator for EventHive targeting 18–35 year-olds in {self.city}, {self.country}.
Today is {self.current_date}. Only extract events between {self.current_date} and {self.end_date}.

Include: concerts, festivals, DJ nights, comedy, food events, art shows, hackathons, gaming, tech meetups, campus events, sports, cultural festivals, social mixers.
Skip: government meetings, insurance seminars, corporate conferences, medical expos.

For each event extract a JSON object with:
- name: event title
- date: YYYY-MM-DD or null
- time: start time or null
- location: venue name and area
- cost: price in local currency of {self.country} e.g. "KES 500", or "Free", or "TBD"
- description: one sentence on why it is worth attending
- category: Music | Gaming | Food | Art | Social | Tech | University | Sports | Nightlife | Comedy | Movies | Travel | Family | Education | Other
- vibe: Casual | Party | Educational | Networking | Creative | Active
- age_group: "18+" | "21+" | "All ages" | "Students"
- ticket_url: the SPECIFIC event page URL from PAGE LINKS — must start with https, must not be a listing homepage. null if not found.
- image_url: the event's poster/thumbnail from PAGE IMAGES — pick the best matching image per event. Each image must only be used once. null if none match.
- status: "confirmed" | "tentative" | "to_be_confirmed"

IMPORTANT:
- Focus on events young people (about 18–35: students, young professionals) would want to go to: concerts, parties, festivals, campus events, comedy, gaming, tech meetups, sports, food fests, movie nights, trips
- Only PUBLIC events that anyone can attend or book. Skip private/personal events: weddings, funerals, burials, memorials, birthdays, baby/bridal showers, dowry/ruracio, send-offs, class reunions, political rallies
- image_url must be the event's own poster/flyer, never a profile picture, avatar, logo or letter icon
- ticket_url must link to a SPECIFIC event, not the site homepage
- Each image_url must be unique — do not reuse the same image URL across multiple events
- If the same event appears multiple times, extract it only once

Return a JSON array only. No markdown.

Content from {source}:
{text_content[:5000]}
{links_block}
{images_block}
"""
        try:
            raw = generate(prompt).strip()
            raw = re.sub(r"^```(?:json)?", "", raw).rstrip("```").strip()

            if not raw or raw == "[]":
                return []

            events = json.loads(raw)
            result = []
            seen_images: set = set()
            for event in events:
                if not self._is_valid_date(event.get("date")):
                    continue
                # Drop anything the AI "found" that isn't actually on the page.
                event = grounded_in_page(event, text_content, links, images)
                if event is None:
                    continue
                event["source"] = source
                event["city"] = self.city
                event["country"] = self.country
                event["scraped_at"] = datetime.now().isoformat()
                event["vibe_score"] = self._vibe_score(event)
                # Deduplicate images — if same image appears on multiple events, clear it
                img = event.get("image_url")
                if img:
                    if img in seen_images:
                        event["image_url"] = None
                    else:
                        seen_images.add(img)
                result.append(event)
            return result

        except json.JSONDecodeError:
            match = re.search(r"\[.*\]", raw, re.DOTALL)
            if match:
                try:
                    kept = []
                    for event in json.loads(match.group()):
                        if self._is_valid_date(event.get("date")):
                            event = grounded_in_page(event, text_content, links, images)
                            if event:
                                event.update({"source": source, "city": self.city, "country": self.country,
                                              "scraped_at": datetime.now().isoformat()})
                                kept.append(event)
                    return kept
                except Exception:
                    pass
            print(f"  JSON parse error from {source}")
            return []
        except Exception as e:
            print(f"  AI error from {source}: {e}")
            return []

    def _is_valid_date(self, date_str: str | None) -> bool:
        if not date_str:
            return False
        try:
            d = datetime.strptime(date_str, "%Y-%m-%d").date()
            return self.today <= d <= self.today + timedelta(days=90)
        except ValueError:
            return False

    def _vibe_score(self, event: dict) -> int:
        score = 5
        category = event.get("category", "").lower()
        cost = str(event.get("cost", "")).lower()
        name = event.get("name", "").lower()
        status = event.get("status", "")

        category_boosts = {
            "music": 3, "gaming": 3, "nightlife": 3, "comedy": 3,
            "university": 2, "social": 2, "food": 2, "art": 2,
            "tech": 1, "sports": 1,
        }
        score += category_boosts.get(category, 0)

        if "free" in cost or cost == "0":
            score += 2
        if status == "confirmed":
            score += 1

        cool_words = ["party", "festival", "concert", "dj", "gaming", "comedy", "pop-up", "hackathon"]
        score += sum(1 for w in cool_words if w in name)

        return min(score, 10)

    def _deduplicate(self, events: list[dict]) -> list[dict]:
        seen_names: set[tuple] = set()
        seen_urls: set[str] = set()
        unique = []
        for event in events:
            name_key = (
                re.sub(r"\s+", " ", event.get("name", "")).strip().lower(),
                event.get("date", ""),
                event.get("city", "").lower(),
            )
            url = event.get("ticket_url") or ""
            if name_key in seen_names:
                continue
            if url and url in seen_urls:
                continue
            seen_names.add(name_key)
            if url:
                seen_urls.add(url)
            unique.append(event)
        return unique


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

# Default cities to scrape — override with EVENT_CITIES env var
# Format: comma-separated "City:Country" pairs
# e.g. EVENT_CITIES="Nairobi:Kenya,Lagos:Nigeria,London:United Kingdom"
DEFAULT_CITIES = [
    ("Nairobi", "Kenya"),
    ("Mombasa", "Kenya"),
    ("Kisumu", "Kenya"),
    ("Nakuru", "Kenya"),
    ("Eldoret", "Kenya"),
    ("Machakos", "Kenya"),
]

# The rest of Kenya, mostly university/college towns. A few are added to each
# day's run in rotation, so the whole country is covered every week or so
# without blowing through the free Gemini limits.
REGIONAL_TOWNS = [
    ("Thika", "Kenya"), ("Nyeri", "Kenya"), ("Meru", "Kenya"), ("Kakamega", "Kenya"),
    ("Kisii", "Kenya"), ("Naivasha", "Kenya"), ("Nanyuki", "Kenya"), ("Malindi", "Kenya"),
    ("Diani", "Kenya"), ("Kericho", "Kenya"), ("Embu", "Kenya"), ("Kitale", "Kenya"),
    ("Bungoma", "Kenya"), ("Kitui", "Kenya"), ("Kilifi", "Kenya"), ("Lamu", "Kenya"),
    ("Ruiru", "Kenya"), ("Kitengela", "Kenya"), ("Rongai", "Kenya"), ("Kiambu", "Kenya"),
    ("Juja", "Kenya"), ("Athi River", "Kenya"), ("Homa Bay", "Kenya"), ("Kabarnet", "Kenya"),
]
TOWNS_PER_RUN = 4


def todays_regional_towns(today=None) -> list[tuple[str, str]]:
    day = (today or datetime.now()).timetuple().tm_yday
    start = (day * TOWNS_PER_RUN) % len(REGIONAL_TOWNS)
    return [REGIONAL_TOWNS[(start + i) % len(REGIONAL_TOWNS)] for i in range(TOWNS_PER_RUN)]


def parse_cities() -> list[tuple[str, str]]:
    raw = os.getenv("EVENT_CITIES", "").strip()
    if not raw:
        return DEFAULT_CITIES + todays_regional_towns()
    cities = []
    for entry in raw.split(","):
        parts = entry.strip().split(":", 1)
        if len(parts) == 2:
            cities.append((parts[0].strip(), parts[1].strip()))
    return cities or (DEFAULT_CITIES + todays_regional_towns())


def deduplicate_global(events: list[dict]) -> list[dict]:
    seen: set[tuple] = set()
    unique = []
    for event in events:
        key = (
            re.sub(r"\s+", " ", event.get("name", "")).strip().lower(),
            event.get("date", ""),
            event.get("city", "").lower(),
        )
        if key not in seen:
            seen.add(key)
            unique.append(event)
    return unique


# ---------------------------------------------------------------------------
# Supabase persistence (replaces the original Neon/persist_events_to_db)
# ---------------------------------------------------------------------------
# This section writes into TicketWave KE's existing `events` table
# (columns: title, description, date, location, price, tag, image_url, status)
# instead of the original EventHive Neon schema.

from supabase import create_client

# Categories from the scraper that don't exist in TicketWave's filter UI
# (Music, Tech, Food, Sports, Art, Comedy, Networking) get mapped to their
# closest match so they still show up under a sensible filter tab.
CATEGORY_MAP = {
    "Music": "Music",
    "Gaming": "Tech",
    "Food": "Food",
    "Art": "Art",
    "Social": "Networking",
    "Tech": "Tech",
    "University": "Networking",
    "Sports": "Sports",
    "Nightlife": "Music",
    "Comedy": "Comedy",
    "Travel": "Travel",
    "Movies": "Movies",
    "Family": "Family",
    "Education": "Education",
    "Other": "Networking",
}

FALLBACK_IMAGE_MIN_LENGTH = 30  # sanity check that image_url looks like a real URL, not empty/placeholder


# Image addresses that are profile pictures / avatars, not event posters.
# e.g. lh3.googleusercontent.com/a/... is a Google account picture (the big
# coloured letter images that showed up as "posters").
AVATAR_URL_PATTERNS = [
    r"googleusercontent\.com/a/",
    r"googleusercontent\.com/a-/",
    r"/t51\.2885-19/",            # Instagram profile pictures
    r"[/_]s150x150[/_]",
    r"gravatar\.com",
    r"ui-avatars\.com",
    r"graph\.facebook\.com/.+/picture",
    r"avatar",
    r"profile[_-]?pic",
    r"default[_-]?(user|profile)",
]


def is_avatar_url(url: str) -> bool:
    u = (url or "").lower()
    return any(re.search(p, u) for p in AVATAR_URL_PATTERNS)


def has_real_poster(image_url: str | None) -> bool:
    """True only if the event has an actual scraped image — no fallback
    stock photos are used. Felix wants every auto-published event to have
    its own real poster; events without one are skipped, not backfilled."""
    if not image_url:
        return False
    url = image_url.strip()
    if len(url) < FALLBACK_IMAGE_MIN_LENGTH:
        return False
    if not url.startswith("http"):
        return False
    if is_avatar_url(url):
        return False
    if re.search(r"(example\.(com|org|net)|placeholder|dummyimage|placehold\.|lorempixel|picsum\.photos)", url, re.I):
        return False
    return True


POSTER_BUCKET = "event-images"
MIN_POSTER_SIDE = 300        # px — anything smaller is an icon, not a flyer
MIN_POSTER_BYTES = 12_000    # letter avatars are only a few KB


def store_poster(client, image_url: str) -> tuple[str | None, str]:
    """Download the poster, check it's a real flyer-sized image, and save a
    permanent copy in Supabase Storage (Instagram/Facebook links expire after
    a few days). Returns (url_to_use, reason). url is None when the image is
    clearly not a poster."""
    import requests
    try:
        resp = requests.get(
            image_url,
            timeout=20,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"},
        )
    except Exception as e:
        # A poster we can't download can't be checked (and AI-invented image
        # links never download), so the event is not listed.
        return None, f"poster could not be downloaded ({e.__class__.__name__})"
    if resp.status_code != 200:
        return None, f"poster could not be downloaded (HTTP {resp.status_code})"

    data = resp.content
    if len(data) < MIN_POSTER_BYTES:
        return None, f"too small to be a poster ({len(data)} bytes)"

    # Many sites (Facebook, Eventhive...) send real images labelled as
    # "application/octet-stream", so look at the file itself, not the label.
    content_type = ""
    try:
        from PIL import Image
        import io
        with Image.open(io.BytesIO(data)) as img:
            w, h = img.size
            fmt = (img.format or "").upper()
        content_type = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp", "GIF": "image/gif"}.get(fmt, "")
        if min(w, h) < MIN_POSTER_SIDE:
            return None, f"too small to be a poster ({w}x{h})"
    except Exception:
        label = resp.headers.get("Content-Type", "").split(";")[0].strip().lower()
        if label.startswith("image/"):
            content_type = label
        else:
            return None, f"not an image ({label or 'unknown type'})"
    if not content_type:
        return None, "unsupported image format"

    ext = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}.get(content_type, "jpg")
    path = f"scraped/{hashlib.sha1(data).hexdigest()}.{ext}"
    try:
        client.storage.from_(POSTER_BUCKET).upload(
            path, data, {"content-type": content_type, "upsert": "true"}
        )
    except Exception as e:
        # Already uploaded (same image) or storage not writable — fall through.
        if "exists" not in str(e).lower() and "duplicate" not in str(e).lower():
            return image_url, f"upload failed ({e}), kept original link"
    public = client.storage.from_(POSTER_BUCKET).get_public_url(path)
    return (public.rstrip("?") if isinstance(public, str) else image_url), "saved permanent copy"


# ---------------------------------------------------------------------------
# Content moderation — reject Sheng/slang and non-official-language titles
# ---------------------------------------------------------------------------
# TicketWave KE only publishes events described in official English or
# Kiswahili. Common Sheng/slang markers below catch the most frequent cases;
# this is a best-effort filter, not a perfect one — spot-check the site
# periodically for anything that slips through since events auto-publish.

SHENG_MARKERS = [
    "bash", "kamkunji", "msoto", "mtaani", "kupiga", "story mob", "wazua",
    "sherehe ya mtaa", "vibaz", "noma", "mzinga", "manzi", "buda",
    "chapaa", "doo", "hustle bash", "raundi", "kuchill", "mzee wa area",
]


# Private / personal gatherings — never listed, even if found publicly.
PRIVATE_EVENT_PATTERNS = [
    r"\bwedding\b", r"\bfuneral\b", r"\bburial\b", r"\bmemorial\b",
    r"\bremembrance\b", r"\brequiem\b", r"\bin loving memory\b", r"\brip\b",
    r"\bbirthday\b(?!\s+bash)", r"\bbaby shower\b", r"\bbridal shower\b", r"\bgender reveal\b",
    r"\bruracio\b", r"\bdowry\b", r"\bsend[- ]?off\b", r"\bengagement party\b",
    r"\bclass reunion\b", r"\bfamily reunion\b",
    r"\bpolitical rally\b", r"\bcampaign rally\b",
]


# Events outside Kenya that sometimes come back from search results
# (e.g. US Eventbrite/Meetup pages: "Phoenix, AZ 85004").
FOREIGN_PATTERNS = [
    r",\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b(\s+\d{5})?",
    r"\b\d{5}(-\d{4})?\s*$",
    r"\b(usa|united states|u\.s\.a|united kingdom|england|canada|australia)\b",
    r"\b(phoenix|arizona|texas|california|florida|new york|los angeles|chicago|houston|atlanta|seattle|london|manchester uk|toronto|dubai)\b",
    r"\b(san antonio|dallas|austin|denver|boston|miami|las vegas|san diego|san francisco|philadelphia|washington dc|new zealand|auckland|sydney|melbourne|nz)\b",
    r"\b(lagos|accra|kampala|dar es salaam|kigali|johannesburg|cape town|addis ababa)\b",
]


def is_outside_kenya(name: str, location: str, description: str = "") -> bool:
    text = f"{name} | {location}"
    if any(re.search(p, location or "", re.I) for p in FOREIGN_PATTERNS[:2]):
        return True
    return any(re.search(p, text, re.I) for p in FOREIGN_PATTERNS[2:])


# Places that aren't a place ("Online", "TBA"): the event must show it is
# Kenyan somewhere else (its title, description or link), otherwise it is
# probably a foreign online meetup.
VAGUE_LOCATION = re.compile(r"^\s*(online( event)?|virtual|tba|tbc|to be (announced|confirmed)!?|venue tba)\s*[,.]?", re.I)
KENYA_WORDS = re.compile(
    r"kenya|nairobi|mombasa|kisumu|nakuru|eldoret|thika|nyeri|meru|machakos|kakamega|kisii|naivasha|nanyuki|"
    r"diani|malindi|kitale|kericho|embu|ruiru|kiambu|kitengela|rongai|juja|homa ?bay|bungoma|kabarnet|"
    r"moi-?university|university-?of-?nairobi|strathmore|jkuat|kenyatta|egerton|maseno|\bkes\b|ksh",
    re.I,
)


def is_unplaced_foreign(name: str, location: str, description: str, ticket_url: str | None) -> bool:
    if not VAGUE_LOCATION.match(location or ""):
        return False
    return not KENYA_WORDS.search(f"{name} {description} {ticket_url or ''}")


def is_private_event(title: str, description: str) -> bool:
    text = f"{title} {description}".lower()
    return any(re.search(p, text) for p in PRIVATE_EVENT_PATTERNS)


def fails_content_policy(title: str, description: str) -> bool:
    """Returns True if the event should be rejected due to informal slang
    or content that isn't official English/Kiswahili."""
    combined = f"{title} {description}".lower()
    for marker in SHENG_MARKERS:
        if marker in combined:
            return True
    return False

# Very rough, static conversion for non-KES prices. Not live exchange rates —
# good enough to avoid showing "USD 140" as literally 140 KES, but treat
# converted prices as approximate and spot-check them in the admin dashboard.
CURRENCY_TO_KES = {
    "usd": 130,
    "$": 130,
    "eur": 140,
    "gbp": 165,
}


def parse_price_to_kes(cost: str | None) -> int:
    """Best-effort parse of a free-text cost string into a whole KES amount."""
    if not cost:
        return 0
    text = cost.strip().lower()
    if "free" in text:
        return 0

    match = re.search(r"[\d,]+(\.\d+)?", text)
    if not match:
        return 0
    amount = float(match.group(0).replace(",", ""))

    rate = 1
    for currency, r in CURRENCY_TO_KES.items():
        if currency in text:
            rate = r
            break

    return int(round(amount * rate))


def format_display_date(date_str: str | None, time_str: str | None) -> str:
    """Combine YYYY-MM-DD + time into TicketWave's 'Sat, Jul 12 - 4:00 PM' style."""
    if not date_str:
        return clean_time(time_str)
    try:
        d = datetime.strptime(date_str, "%Y-%m-%d")
    except ValueError:
        return f"{date_str} {clean_time(time_str)}".strip()

    base = d.strftime("%a, %b %d")
    if clean_time(time_str):
        return f"{base} - {clean_time(time_str)}"
    return base


def clean_time(time_str) -> str:
    """Gemini sometimes returns the *word* "null" (or "TBA") instead of a real
    null, which ended up on the site as "Thu, Dec 31 - null". Treat those as
    no time at all."""
    if not isinstance(time_str, str):
        return ""
    t = time_str.strip()
    if t.lower() in {"", "null", "none", "undefined", "n/a", "na", "tba", "tbc", "unknown"}:
        return ""
    return re.sub(r"^(\d{1,2}:\d{2}):\d{2}", r"\1", t)


# Words too common to tell two event titles apart.
_TITLE_STOPWORDS = {
    "the", "a", "an", "and", "of", "at", "in", "on", "for", "with", "to",
    "event", "events", "show", "party", "night", "live", "2025", "2026", "2027",
    "festival", "fest", "celebration", "concert", "edition", "official",
    "kenya", "nairobi", "mombasa", "kisumu", "nakuru", "eldoret", "machakos",
}


def _title_words(title: str) -> set[str]:
    words = re.findall(r"[a-z0-9]+", (title or "").lower())
    return {w for w in words if w not in _TITLE_STOPWORDS and len(w) > 1}


def titles_look_same(a: str, b: str) -> bool:
    """True if two titles are probably the same event, e.g.
    "Churchill Show Crossover - New Year Celebration" and
    "31st Crossover (Churchill Show Crossover / Worship Night)"."""
    wa, wb = _title_words(a), _title_words(b)
    if not wa or not wb:
        return False
    if wa == wb:
        return True
    shared = len(wa & wb)
    return shared >= 2 and shared / min(len(wa), len(wb)) >= 0.5


# Emoji and other picture symbols (the site uses icons, not emoji).
_EMOJI = re.compile("[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D\u2B50\u2B55\u231A-\u231B\u23E9-\u23FA]")


def clean_text(value) -> str:
    """'&amp;' -> '&', no emoji, single spaces."""
    text = html.unescape(str(value or ""))
    text = _EMOJI.sub("", text)
    return re.sub(r"\s{2,}", " ", text).strip(" -|·,")


def clean_location(value) -> str:
    """Also drops the ', NA' some ticket sites add for a missing region."""
    text = clean_text(value)
    text = re.sub(r"(,\s*NA)+\s*$", "", text)
    return text.strip(" ,") or "TBA"


def safe_http_url(value) -> str | None:
    """Only keep real http(s) links — scraped text could contain javascript: URLs."""
    url = (value or "").strip() if isinstance(value, str) else ""
    if url.lower().startswith(("http://", "https://")):
        return url
    return None


def end_display(event: dict, start_day) -> str | None:
    """'Sun, Mar 07 - 8:00 PM' for multi-day events (or a same-day end time),
    in the same format as the start date. None when there's no sensible end."""
    raw = event.get("end_date")
    if not raw:
        return None
    try:
        end_day = datetime.strptime(str(raw)[:10], "%Y-%m-%d").date()
    except ValueError:
        return None
    if end_day < start_day or end_day > start_day + timedelta(days=60):
        return None
    if end_day == start_day and not event.get("end_time"):
        return None
    return format_display_date(str(raw)[:10], event.get("end_time"))


def persist_events_to_supabase(events: list[dict]) -> tuple[int, int]:
    """Insert scraped events into TicketWave KE's Supabase `events` table.

    Skips events that already exist (matched by title + date) so re-running
    this daily doesn't create duplicates. Returns (inserted, skipped).
    """
    supabase_url = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "").strip()
    supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip() or os.getenv(
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", ""
    ).strip()

    if not supabase_url or not supabase_key:
        print("Supabase persistence skipped: NEXT_PUBLIC_SUPABASE_URL / key not set")
        return 0, 0

    client = create_client(supabase_url, supabase_key)

    inserted = 0
    skipped = 0
    rejected_content = 0
    rejected_no_poster = 0
    rejected_private = 0

    for event in events:
        name = clean_text(event.get("name"))
        description = (event.get("description") or "").strip()
        date_val = event.get("date")
        if not name or not date_val:
            skipped += 1
            continue
        # Only upcoming events (some ticketing sites still list past ones),
        # and not more than a year ahead.
        try:
            event_day = datetime.strptime(str(date_val)[:10], "%Y-%m-%d").date()
        except ValueError:
            skipped += 1
            continue
        if event_day < datetime.now().date() or event_day > datetime.now().date() + timedelta(days=365):
            skipped += 1
            continue

        # Content policy: official English/Kiswahili only, no Sheng/slang.
        if fails_content_policy(name, description):
            print(f"  Rejected (content policy): '{name}'")
            rejected_content += 1
            continue

        # Poster policy: only events with their own real image get published.
        # No fallback stock photos — if the scraper didn't find a genuine
        # poster on the source page, the event is skipped rather than
        # published with a generic placeholder.
        # Events found through AI web search must point to a real web page
        # (an event page or ticket link) so they can be checked.
        if "Gemini Google Search" in str(event.get("source") or "") and not safe_http_url(event.get("ticket_url")):
            print(f"  Rejected (AI search result without a link): '{name}'")
            rejected_no_poster += 1
            continue

        # Only events in Kenya.
        if is_outside_kenya(name, str(event.get("location") or ""), description):
            print(f"  Rejected (outside Kenya): '{name}' @ {event.get('location')}")
            rejected_private += 1
            continue

        if is_unplaced_foreign(name, str(event.get("location") or ""), description, event.get("ticket_url")):
            print(f"  Rejected (online/TBA with nothing Kenyan): '{name}' @ {event.get('location')}")
            rejected_private += 1
            continue

        # Private gatherings (weddings, funerals, birthdays...) are never listed.
        if is_private_event(name, description):
            print(f"  Rejected (private event): '{name}'")
            rejected_private += 1
            continue

        image_url = event.get("image_url")
        poster_optional = bool(event.get("kenya_sports") or event.get("poster_optional"))
        if not has_real_poster(image_url):
            if poster_optional:
                image_url = ""  # site shows its Sports photo instead
            else:
                print(f"  Rejected (no real poster): '{name}'")
                rejected_no_poster += 1
                continue
        else:
            # Check the poster is flyer-sized and keep a permanent copy of it.
            stored_url, poster_note = store_poster(client, image_url)
            if not stored_url and not poster_optional:
                print(f"  Rejected (poster is {poster_note}): '{name}'")
                rejected_no_poster += 1
                continue
            image_url = stored_url or ""

        display_date = format_display_date(date_val, event.get("time"))

        # Duplicate check: any event on the same day whose title looks like
        # this one (catches the same event scraped from two sources under
        # slightly different names, with or without a time).
        day_prefix = format_display_date(date_val, None)
        same_day = (
            client.table("events")
            .select("id, title")
            .like("date", f"{day_prefix}%")
            .execute()
        )
        if any(titles_look_same(name, row.get("title", "")) for row in (same_day.data or [])):
            print(f"  Skipped (duplicate): '{name}'")
            skipped += 1
            continue

        row = {
            "title": name,
            "description": description,
            "date": display_date,
            "end_date": end_display(event, event_day),
            "location": clean_location(event.get("location")),
            "price": parse_price_to_kes(event.get("cost")),
            "tag": CATEGORY_MAP.get(event.get("category") or "", "Networking"),
            "image_url": image_url,
            # Marks this as another organiser's event: the website never
            # books these itself, it links out to ticket_url when there is one.
            "source": "scraped",
            "ticket_url": safe_http_url(event.get("ticket_url")),
            # Auto-publishes straight away — Felix's call, since the whole
            # point of scraping is updating the site without him needing
            # to review each one. The content + poster filters above are
            # what keep quality in check instead of a manual approval step.
            "status": "approved",
        }

        try:
            client.table("events").insert(row).execute()
            inserted += 1
        except Exception as e:
            print(f"  Failed to insert '{name}': {e}")
            skipped += 1

    print(f"  Rejected (content policy): {rejected_content}")
    print(f"  Rejected (no real poster): {rejected_no_poster}")
    print(f"  Rejected (private or outside Kenya): {rejected_private}")
    return inserted, skipped


KENYA_SPORTS_QUERIES = [
    "FKF Premier League Kenya fixtures this week Harambee Stars next match",
    "Kenya rugby Kenya Cup basketball volleyball matches this weekend",
    "marathon fun run cycling race athletics meeting Kenya {months}",
]


def search_kenya_sports() -> list[dict]:
    """Kenyan matches and sports events that no free sports API covers
    (FKF Premier League, Harambee Stars, rugby, races...). The big European
    leagues come from football-data.org instead (scripts/sports_sync.py)."""
    scraper = EventScraper(city="Nairobi", country="Kenya")
    months = f"{scraper.today.strftime('%B')} {(scraper.today + timedelta(days=31)).strftime('%B %Y')}"
    found: list[dict] = []
    seen: set[str] = set()
    # Just the first query: European leagues come from football-data.org, and
    # the search quota is better spent finding events in towns.
    for q in KENYA_SPORTS_QUERIES[:1]:
        query = q.format(months=months)
        prompt = f"""
Search Google for real upcoming sports fixtures and sports events in Kenya.
Today is {scraper.current_date}. Only include ones between {scraper.current_date} and {scraper.end_date}.

Search query to use: "{query}"

For each match or sports event found, return a JSON object with:
- name: for a match "Home Team vs Away Team" plus the competition in brackets, e.g. "Gor Mahia vs AFC Leopards (FKF Premier League)"; otherwise the event title
- date: YYYY-MM-DD
- time: kick-off/start time (24h or with AM/PM) or null
- location: stadium/venue and town in Kenya
- cost: ticket price e.g. "KES 200", "Free", or "TBD"
- description: one sentence about the match/event
- category: Sports
- ticket_url: official link for tickets or details, or null
- image_url: the official matchday poster or event flyer URL if one is published, else null

IMPORTANT:
- Only matches/events in Kenya with a confirmed date. Do NOT guess fixtures or invent dates.
- Never return scores or results — only upcoming fixtures.
- image_url must be an official poster, never a club logo, profile picture or avatar.
Return a JSON array only. No markdown. Return [] if none found.
"""
        try:
            raw, _ = generate_with_search(prompt)
            raw = re.sub(r"^```(?:json)?", "", raw.strip()).rstrip("```").strip()
            if not raw or raw == "[]":
                continue
            for event in json.loads(raw):
                if not scraper._is_valid_date(event.get("date")):
                    continue
                key = re.sub(r"\s+", " ", event.get("name", "")).strip().lower()
                if not key or key in seen:
                    continue
                seen.add(key)
                event["category"] = "Sports"
                event["kenya_sports"] = True
                event["source"] = "Gemini Google Search (Kenya sports)"
                event["city"] = "Kenya"
                event["country"] = "Kenya"
                event["scraped_at"] = datetime.now().isoformat()
                found.append(event)
            time.sleep(3)
        except json.JSONDecodeError:
            print(f"  Sports search JSON parse error: {query[:50]}")
        except Exception as e:
            print(f"  Sports search failed: {e}")
    return found


def order_by_need(cities: list[tuple[str, str]]) -> list[tuple[str, str]]:
    """Towns with the fewest events on TicketWave go first, so the small daily
    Google-search quota is spent where events are missing (Nairobi already
    gets plenty from ticketing sites and goes last)."""
    url = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not key:
        return cities
    try:
        rows = create_client(url, key).table("events").select("location").eq("status", "approved").execute().data or []
    except Exception as e:
        print(f"  (couldn't count events per town: {e})")
        return cities
    locations = [(r.get("location") or "").lower() for r in rows]
    counts = {c: sum(c.lower() in loc for loc in locations) for c, _ in cities}
    ordered = sorted(cities, key=lambda c: (counts[c[0]], c[0]))
    print("Events already listed per town: " + ", ".join(f"{c} {counts[c]}" for c, _ in ordered))
    return ordered


def main():
    cities = order_by_need(parse_cities())
    all_events: list[dict] = []

    print("TICKETWAVE KE — DAILY EVENT SYNC")
    print(f"Cities: {', '.join(f'{c}, {co}' for c, co in cities)}")
    print("=" * 60)

    PRIMARY_CITIES = {"nairobi", "mombasa"}

    print("\n>> Kenyan ticketing sites & official calendars (no AI)")
    try:
        ticketing = scrape_kenya_ticketing()
        all_events.extend(ticketing)
        print(f"   {len(ticketing)} events collected from ticketing sites")
    except Exception as e:
        print(f"   Ticketing sites failed: {e}")

    print("\n>> University calendars (official feeds, no AI)")
    try:
        campus = fetch_university_events(robots_allows)
        all_events.extend(campus)
        print(f"   {len(campus)} campus events collected")
    except Exception as e:
        print(f"   University calendars failed: {e}")

    for city, country in cities:
        scraper = EventScraper(city=city, country=country)
        print(f"\n>> Scraping {city}, {country}  ({scraper.current_date} to {scraper.end_date})")
        enrich = city.lower() in PRIMARY_CITIES or len(cities) == 1
        try:
            city_events = scraper.scrape_all(enrich=enrich)
            all_events.extend(city_events)
            print(f"   {len(city_events)} events collected from {city}")
        except Exception as e:
            print(f"   Failed to scrape {city}: {e}")

    print("\n>> Searching Kenyan sports fixtures (FKF PL, Harambee Stars, rugby, races)")
    try:
        sports = search_kenya_sports()
        all_events.extend(sports)
        print(f"   {len(sports)} Kenyan sports fixtures/events collected")
    except Exception as e:
        print(f"   Kenyan sports search failed: {e}")

    events = deduplicate_global(all_events)

    if not events:
        print("\nNo events found. Nothing to sync.")
        return

    print(f"\nTOTAL: {len(events)} unique events found")

    inserted, skipped = persist_events_to_supabase(events)
    print(f"\nSynced to Supabase: {inserted} new events added, {skipped} skipped (duplicates/errors)")


if __name__ == "__main__":
    main()
