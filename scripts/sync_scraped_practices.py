#!/usr/bin/env python3
"""Fetch scraped places, merge them into one JSON registry, then generate pages.

The registry is data/practices.json. A practice record owns its reviews; there is
no companion reviews file. Existing records are matched by practice_id and only
non-empty values from the scraper replace the stored values.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import unicodedata
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "data" / "practices.json"
SPECIALTY_MAP = {
    "gynécologue-obstétricien": "gynecologie", "gynécologue": "gynecologie", "clinique pour femmes": "gynecologie", "médecin spécialiste de la fertilité": "gynecologie",
    "médecin": "medecine-generale", "médecin généraliste": "medecine-generale", "cabinet médical": "medecine-generale", "dermatologue": "dermatologie", "neurologue": "neurologie", "pédiatre": "pediatrie", "psychiatre": "psychiatrie",
}
SPECIALTY_MAP.update({"cardiologue": "cardiologie", "cardiologist": "cardiologie"})


def load_local_env() -> None:
    """Load local script configuration without exposing it to the browser bundle."""
    for filename in (".env", ".env.local"):
        path = ROOT / filename
        if not path.exists():
            continue
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def clean(value: Any) -> str:
    return str(value or "").strip()


def slugify(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-") or "practice"


def first(item: dict[str, Any], *keys: str) -> str:
    for key in keys:
        value = item.get(key)
        if value not in (None, ""):
            return clean(value)
    return ""


def unwrap_places(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        candidates = payload
    elif isinstance(payload, dict):
        candidates = next((payload[key] for key in ("practices", "places", "items", "results", "data") if isinstance(payload.get(key), list)), None)
        if candidates is None and isinstance(payload.get("json"), list):
            candidates = payload["json"]
    else:
        candidates = None
    if not isinstance(candidates, list):
        raise ValueError("Webhook response must be an array or contain practices, places, items, results, or data.")
    return [item["json"] if isinstance(item, dict) and isinstance(item.get("json"), dict) else item for item in candidates if isinstance(item, dict)]


def normalize_reviews(value: Any) -> list[dict[str, Any]]:
    if not isinstance(value, list):
        return []
    reviews = []
    for review in value:
        if not isinstance(review, dict):
            continue
        author, text = first(review, "author", "author_name", "reviewer", "name"), first(review, "text", "review_text", "comment")
        try:
            rating = int(review.get("rating", review.get("stars", 0)))
        except (TypeError, ValueError):
            rating = 0
        if author and text and rating in {1, 2, 3, 4, 5}:
            reviews.append({"author": author, "text": text, "rating": rating})
    return reviews


def normalize(item: dict[str, Any]) -> dict[str, Any] | None:
    practice_id = first(item, "practice_id", "placeId", "place_id", "id", "cid")
    name = first(item, "business_name", "title", "name")
    city = first(item, "city", "city_name")
    category = first(item, "specialty_slug", "categoryName", "category", "specialty").lower()
    specialty = category if category in set(SPECIALTY_MAP.values()) else SPECIALTY_MAP.get(category, "")
    phone = first(item, "phone", "phoneUnformatted", "phone_unformatted")
    if not all((practice_id, name, city, specialty, phone)):
        return None
    hours = item.get("hours")
    if not isinstance(hours, str):
        hours = " | ".join(f"{first(day, 'day')}: {first(day, 'hours')}" for day in (item.get("openingHours") or []) if isinstance(day, dict) and first(day, "day") and first(day, "hours"))
    return {
        "practice_id": practice_id, "business_name": name, "slug": slugify(first(item, "slug") or name), "city_slug": slugify(city), "specialty_slug": specialty, "country": first(item, "country", "countryCode") or "MA",
        "address": first(item, "address", "full_address"), "phone": phone, "whatsapp_phone": first(item, "whatsapp_phone", "whatsapp"), "website": first(item, "website"), "google_maps_url": first(item, "google_maps_url", "url_maps", "url", "maps_url"),
        "google_rating": first(item, "google_rating", "totalScore", "rating"), "google_review_count": first(item, "google_review_count", "reviewsCount", "review_count"), "description": first(item, "description"), "hours": hours or "", "services": first(item, "services"), "languages": first(item, "languages"),
        "postal_code": first(item, "postal_code", "postalCode"), "region": first(item, "region", "state"), "email": first(item, "email"), "latitude": first(item, "latitude", "location/lat"), "longitude": first(item, "longitude", "location/lng"), "image_url": first(item, "image_url", "imageUrl") or (item.get("imageUrls") or [""])[0], "images": item.get("images") if isinstance(item.get("images"), list) else [{"type": "image", "url": url, "alt": ""} for url in (item.get("imageUrls") or []) if isinstance(url, str)],
        "reviews": normalize_reviews(item.get("reviews")), "last_verified": first(item, "last_verified", "scrapedAt")[:10] or datetime.now(timezone.utc).date().isoformat(), "source_url": first(item, "source_url", "searchPageUrl"),
    }


def fetch(url: str, secret: str) -> Any:
    headers = {"Accept": "application/json", "User-Agent": "CliniqPro-directory-sync/1.0"}
    if secret:
        headers["X-Cliniqpro-Webhook-Secret"] = secret
    request = Request(url, headers=headers)
    with urlopen(request, timeout=45) as response:
        return json.loads(response.read().decode("utf-8"))


def merge(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    merged = dict(existing)
    for key, value in incoming.items():
        if key == "reviews":
            if value:
                merged[key] = value
        elif value not in (None, "", []):
            merged[key] = value
    return merged


def main() -> None:
    load_local_env()
    parser = argparse.ArgumentParser(description="Sync webhook places into the unified registry and generate pages.")
    parser.add_argument("--url", default=os.getenv("N8N_SCRAPED_PLACES_WEBHOOK_URL", ""), help="Webhook URL; defaults to N8N_SCRAPED_PLACES_WEBHOOK_URL")
    parser.add_argument("--secret", default=os.getenv("N8N_WEBHOOK_SECRET", ""), help="Webhook secret; defaults to N8N_WEBHOOK_SECRET")
    parser.add_argument("--skip-generate", action="store_true")
    args = parser.parse_args()
    if not args.url:
        parser.error("Set N8N_SCRAPED_PLACES_WEBHOOK_URL in .env.local or pass --url.")
    payload = fetch(args.url, args.secret)
    incoming = [record for item in unwrap_places(payload) if (record := normalize(item))]
    registry = {"version": 1, "practices": []}
    if REGISTRY.exists():
        registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
    existing = {clean(item.get("practice_id")): item for item in registry.get("practices", []) if isinstance(item, dict) and clean(item.get("practice_id"))}
    created = updated = 0
    for record in incoming:
        if record["practice_id"] in existing:
            existing[record["practice_id"]] = merge(existing[record["practice_id"]], record)
            updated += 1
        else:
            existing[record["practice_id"]] = record
            created += 1
    registry = {"version": 1, "updated_at": datetime.now(timezone.utc).isoformat(), "practices": sorted(existing.values(), key=lambda item: clean(item.get("business_name")).casefold())}
    REGISTRY.parent.mkdir(parents=True, exist_ok=True)
    REGISTRY.write_text(json.dumps(registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Registry synced: {created} created, {updated} updated, {len(registry['practices'])} total.")
    if not args.skip_generate:
        subprocess.run([sys.executable, str(ROOT / "scripts" / "generate_directory_pages.py"), str(REGISTRY), "--output", str(ROOT / "public"), "--site-url", "https://www.cliniqpro.ma", "--directory-name", "CliniqPro Annuaire médical"], check=True, cwd=ROOT)


if __name__ == "__main__":
    main()
