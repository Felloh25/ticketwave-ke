"""One-off: copy free Wikimedia Commons photos into our own storage and set
them on the matching experiences, with the photographer credit the licence
requires. Only fills places that don't have a photo yet, so photos added in
Admin are never replaced. Safe to run again.

Run from GitHub Actions ("Import experience photos") — needs
NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
"""
import hashlib
import io
import os
import sys
import time
from urllib.parse import quote

import requests
from PIL import Image
from supabase import create_client

UA = {"User-Agent": "TicketWaveKE/1.0 (https://ticketwave-ke.vercel.app; photo import)"}
API = "https://commons.wikimedia.org/w/api.php"


def commons_info(file_title: str) -> dict | None:
    r = requests.get(API, params={
        "action": "query", "format": "json", "prop": "imageinfo",
        "iiprop": "url|extmetadata", "iiurlwidth": 1600, "titles": "File:" + file_title,
    }, headers=UA, timeout=30)
    r.raise_for_status()
    page = next(iter(r.json()["query"]["pages"].values()))
    info = (page.get("imageinfo") or [None])[0]
    return info


# Which list to import: experiences (default) or clubs.
TARGETS = {
    "experiences": ("experiences", "experience_photos.tsv", "experiences"),
    "clubs": ("clubs", "club_photos.tsv", "clubs"),
}


def main() -> int:
    url = os.environ["NEXT_PUBLIC_SUPABASE_URL"].strip()
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"].strip()
    db = create_client(url, key)
    table, tsv, folder = TARGETS[sys.argv[1] if len(sys.argv) > 1 else "experiences"]
    rows = [l.rstrip("\n").split("\t") for l in open(os.path.join(os.path.dirname(__file__), tsv), encoding="utf-8")
            if l.strip() and not l.startswith("#")]
    done = skipped = failed = 0
    for slug, file_title, artist, licence in rows:
        exp = db.table(table).select("id, image_url").eq("slug", slug).maybe_single().execute()
        if not exp or not exp.data:
            print(f"  ? {slug}: not in the database"); skipped += 1; continue
        if exp.data.get("image_url"):
            print(f"  = {slug}: already has a photo"); skipped += 1; continue
        try:
            info = commons_info(file_title)
            if not info:
                raise RuntimeError("file not found on Commons")
            lic = (info.get("extmetadata", {}).get("LicenseShortName", {}) or {}).get("value", "")
            if not any(x in lic for x in ("CC BY", "CC0", "Public domain", "PD")):
                raise RuntimeError(f"licence changed to {lic!r}")
            img = requests.get(info.get("thumburl") or info["url"], headers=UA, timeout=60)
            img.raise_for_status()
            # Re-encode as a reasonably sized JPEG
            pic = Image.open(io.BytesIO(img.content)).convert("RGB")
            pic.thumbnail((1600, 1600))
            buf = io.BytesIO()
            pic.save(buf, "JPEG", quality=84, progressive=True)
            data = buf.getvalue()
            path = f"{folder}/commons-{hashlib.sha1(data).hexdigest()[:16]}.jpg"
            db.storage.from_("event-images").upload(path, data, {"content-type": "image/jpeg", "upsert": "true"})
            public = db.storage.from_("event-images").get_public_url(path).rstrip("?")
            credit = f"Photo: {artist} / Wikimedia Commons, {licence}"
            source = "https://commons.wikimedia.org/wiki/File:" + quote(file_title.replace(" ", "_"))
            db.table(table).update({"image_url": public, "image_credit": credit, "image_source": source}).eq("id", exp.data["id"]).execute()
            print(f"  ✓ {slug}: {len(data)//1024} KB — {credit}"); done += 1
        except Exception as e:  # keep going with the others
            print(f"  ✗ {slug}: {e}"); failed += 1
        time.sleep(1)  # be polite to Wikimedia
    print(f"\nDone: {done} added, {skipped} skipped, {failed} failed")
    return 1 if failed and not done else 0


if __name__ == "__main__":
    sys.exit(main())
