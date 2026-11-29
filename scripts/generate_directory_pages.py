#!/usr/bin/env python3
"""Generate factual, static medical-practice directory pages from a CSV file.

Use only information you are entitled to publish and have checked for accuracy.
This script deliberately does not scrape Google Maps or invent descriptions, ratings,
services, or reviews.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import html
import json
import re
import unicodedata
from datetime import date
from pathlib import Path
from typing import Any
from urllib.parse import urlparse


REQUIRED_COLUMNS = {
    "business_name", "slug", "city_slug", "specialty_slug", "country", "address",
    "phone", "description", "last_verified",
}
OPTIONAL_COLUMNS = {
    "postal_code", "region", "email", "hours", "services", "languages", "latitude",
    "longitude", "image_url", "images_json", "source_url", "google_maps_url", "claim_url", "same_as", "whatsapp_phone", "google_rating", "google_review_count", "reviews_json",
}


def clean(value: str | None) -> str:
    return (value or "").strip()


def slugify(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    result = re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-")
    return result or "practice"


def text_list(value: str) -> list[str]:
    return [item.strip() for item in clean(value).split("|") if item.strip()]


def is_absolute_url(value: str) -> bool:
    parsed = urlparse(value)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


def moroccan_whatsapp_number(value: str) -> str | None:
    """Return a WhatsApp-compatible Moroccan mobile number, or None for landlines."""
    digits = re.sub(r"\D", "", value)
    local = digits[3:] if digits.startswith("212") else digits[1:] if digits.startswith("0") else digits
    return f"212{local}" if len(local) == 9 and local[0] in {"6", "7"} else None


def whatsapp_url(record: dict[str, str]) -> str | None:
    number = moroccan_whatsapp_number(record.get("whatsapp_phone") or record["phone"])
    return f"https://wa.me/{number}" if number else None


def format_hours(value: str) -> str:
    """Turn the imported day/hour pipe list into readable, line-by-line HTML."""
    entries = [item.strip() for item in value.split("|") if item.strip()]
    return "".join(f'<span class="directory-hour-line">{html.escape(entry)}</span>' for entry in entries)


def parse_reviews(value: str, line: int) -> list[dict[str, str | int]]:
    if not value:
        return []
    try:
        reviews = json.loads(value)
    except json.JSONDecodeError as error:
        raise ValueError(f"Row {line}: reviews_json must be a JSON array: {error.msg}") from error
    if not isinstance(reviews, list):
        raise ValueError(f"Row {line}: reviews_json must be a JSON array")
    result = []
    for review in reviews:
        if not isinstance(review, dict) or not all(clean(str(review.get(key, ""))) for key in ("author", "rating", "text")):
            raise ValueError(f"Row {line}: each review needs author, rating, and text")
        try:
            rating = int(review["rating"])
        except (TypeError, ValueError) as error:
            raise ValueError(f"Row {line}: review rating must be an integer from 1 to 5") from error
        if rating not in {1, 2, 3, 4, 5}:
            raise ValueError(f"Row {line}: review rating must be from 1 to 5")
        result.append({"author": clean(str(review["author"])), "rating": rating, "text": clean(str(review["text"]))})
    return result


def tag(name: str, content: str, **attrs: str) -> str:
    attributes = " ".join(f'{key}="{html.escape(value, quote=True)}"' for key, value in attrs.items())
    suffix = f" {attributes}" if attributes else ""
    return f"<{name}{suffix}>{content}</{name}>"


def practice_path(record: dict[str, str]) -> str:
    return f"{record['city_slug']}/{record['specialty_slug']}/{record['slug']}/"


def page_url(record: dict[str, str], site_url: str) -> str:
    return f"{site_url}/{practice_path(record)}"


def taxonomy_url(site_url: str, city_slug: str, specialty_slug: str | None = None) -> str:
    path = f"{city_slug}/" if specialty_slug is None else f"{city_slug}/{specialty_slug}/"
    return f"{site_url}/{path}"


def load_taxonomy(path: Path, label: str) -> dict[str, dict[str, str]]:
    try:
        items = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise ValueError(f"{label} catalog not found: {path}") from error
    except json.JSONDecodeError as error:
        raise ValueError(f"Invalid {label} catalog JSON: {path}: {error.msg}") from error
    if not isinstance(items, list):
        raise ValueError(f"{label} catalog must contain a JSON array")
    catalog: dict[str, dict[str, str]] = {}
    for item in items:
        if not isinstance(item, dict) or not all(clean(item.get(key)) for key in ("slug", "name", "intro")):
            raise ValueError(f"Each {label} catalog record needs slug, name, and intro")
        slug = clean(item["slug"])
        if slug != slugify(slug):
            raise ValueError(f"Invalid {label} slug '{slug}'; use lowercase ASCII words separated by dashes")
        if slug in catalog:
            raise ValueError(f"Duplicate {label} slug '{slug}'")
        catalog[slug] = {key: clean(str(value)) for key, value in item.items()}
    return catalog


def write_if_changed(path: Path, content: str) -> str:
    """Write text only when it differs, preserving unchanged page timestamps."""
    exists = path.exists()
    if exists and path.read_text(encoding="utf-8") == content:
        return "unchanged"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content, encoding="utf-8")
    return "updated" if exists else "created"


def schema_for(record: dict[str, str], canonical: str) -> dict[str, Any]:
    address: dict[str, str] = {
        "@type": "PostalAddress",
        "streetAddress": record["address"],
        "addressLocality": record["city_name"],
        "addressCountry": record["country"],
    }
    if record.get("region"):
        address["addressRegion"] = record["region"]
    if record.get("postal_code"):
        address["postalCode"] = record["postal_code"]

    data: dict[str, Any] = {
        "@context": "https://schema.org",
        "@type": "MedicalClinic",
        "name": record["business_name"],
        "url": canonical,
        "description": record["description"],
        "telephone": record["phone"],
        "address": address,
        "medicalSpecialty": record["specialty_name"],
    }
    if is_absolute_url(record.get("website", "")):
        data["sameAs"] = [record["website"]]
    same_as = [url for url in text_list(record.get("same_as", "")) if is_absolute_url(url)]
    if same_as:
        data["sameAs"] = list(dict.fromkeys(data.get("sameAs", []) + same_as))
    if is_absolute_url(record.get("image_url", "")):
        data["image"] = record["image_url"]
    if record.get("latitude") and record.get("longitude"):
        data["geo"] = {"@type": "GeoCoordinates", "latitude": record["latitude"], "longitude": record["longitude"]}
    services = text_list(record.get("services", ""))
    if services:
        data["availableService"] = [{"@type": "MedicalProcedure", "name": service} for service in services]
    if record.get("google_rating") and record.get("google_review_count"):
        data["aggregateRating"] = {"@type": "AggregateRating", "ratingValue": record["google_rating"], "reviewCount": record["google_review_count"]}
    if record.get("reviews"):
        data["review"] = [{"@type": "Review", "author": {"@type": "Person", "name": review["author"]}, "reviewRating": {"@type": "Rating", "ratingValue": review["rating"]}, "reviewBody": review["text"]} for review in record["reviews"]]
    return data


def site_header_html() -> str:
    """Static equivalent of the public SiteHeader component."""
    return """<header class="nav-wrap">
  <a class="site-utility-bar" href="/plans/cabinet"><div class="container site-utility-inner"><span>Plan Cabinet : 9 000 DH au lieu de 15 000 DH · licence à vie</span><span class="site-utility-contact"><span>yassir.amhot@cliniqpro.ma</span><span aria-hidden="true">|</span><span>Support et accompagnement local</span></span></div></a>
  <nav class="nav container" aria-label="Navigation principale"><a class="logo" href="/" aria-label="CliniqPro accueil"><img class="logo-image" src="/assets/icons/favicon.webp" alt="Logo CliniqPro"><span>Cliniq<span>Pro</span></span></a><div class="nav-links"><a href="/">Accueil</a><a href="/fonctionnalites">Fonctionnalités</a><a href="/plans">Plans</a><a href="/services">Services</a></div><div class="nav-actions"><a class="btn btn-small" href="/plans"><span class="button-text">Voir le pricing</span></a></div><button class="mobile-menu-toggle" type="button" aria-label="Ouvrir le menu"><span></span><span></span><span></span></button></nav>
</header>"""


def site_footer_html() -> str:
    """Static equivalent of the public SiteFooter component."""
    return """<footer>
  <div class="container footer-grid"><div><a class="logo footer-logo" href="/" aria-label="CliniqPro accueil"><img class="logo-image" src="/assets/icons/favicon.webp" alt="Logo CliniqPro"><span>Cliniq<span>Pro</span></span></a><p>La plateforme de gestion pensée pour les cabinets médicaux modernes au Maroc.</p><span>Partout au Maroc</span></div><div><strong>Pages principales</strong><a href="/fonctionnalites">Fonctionnalités</a><a href="/plans">Pricing</a><a href="/options-supplementaires">Options supplémentaires</a><a href="/plans/cabinet">Gestion des cabinets médicaux</a><a href="/plans/solo">Réclamer mon logiciel gratuit</a></div><div><strong>Autres pages</strong><a href="/calculateur">Calculateur de revenus</a><a href="/carrieres">Carrières</a><a href="/blog">Blog</a></div><div><strong>Contact</strong><a href="mailto:support@cliniqpro.ma">support@cliniqpro.ma</a><a href="tel:+212677860016">+212 677 860 016</a><nav class="footer-social-links" aria-label="Réseaux sociaux CliniqPro"><a href="https://www.linkedin.com/in/yassir-cliniqpro/" target="_blank" rel="noreferrer" aria-label="LinkedIn"><img src="/assets/icons/linkedin-logo.svg" alt="LinkedIn"></a><a href="https://www.instagram.com/cliniqpro.ma/" target="_blank" rel="noreferrer" aria-label="Instagram"><img src="/assets/icons/instagram-logo.svg" alt="Instagram"></a><a href="https://www.youtube.com/@cliniqpro-maroc" target="_blank" rel="noreferrer" aria-label="YouTube"><img src="/assets/icons/youtube-logo.svg" alt="YouTube"></a></nav></div></div>
  <div class="container footer-bottom"><span>© 2026 CliniqPro. Tous droits réservés.</span><div><a href="/confidentialite">Confidentialité</a><a href="/conditions-utilisation">Conditions d’utilisation</a><a href="/politique-remboursement">Politique de remboursement</a></div></div>
</footer>"""


def render_page(record: dict[str, str], site_url: str, directory_name: str) -> str:
    canonical = page_url(record, site_url)
    name = html.escape(record["business_name"])
    title = f"{record['business_name']} | {record['specialty_name']} à {record['city_name']}"
    description = record["description"][:155].rstrip()
    if len(record["description"]) > 155:
        description += "…"
    description = html.escape(description, quote=True)
    services = text_list(record.get("services", ""))
    languages = text_list(record.get("languages", ""))
    contact_rows = [
        f"<dt>Adresse</dt><dd>{html.escape(record['address'])}, {html.escape(record['city_name'])}</dd>",
        f'<dt>Téléphone</dt><dd><a href="tel:{html.escape(record["phone"], quote=True)}">{html.escape(record["phone"])}</a></dd>',
    ]
    if is_absolute_url(record.get("google_maps_url", "")):
        contact_rows.append(f'<dt>Google Maps</dt><dd><a href="{html.escape(record["google_maps_url"], quote=True)}" rel="nofollow noopener" target="_blank">Voir la fiche Google Maps</a></dd>')
    if record.get("hours"):
        contact_rows.append(f"<dt>Horaires</dt><dd class=\"directory-hours-list\">{format_hours(record['hours'])}</dd>")
    if record.get("email"):
        contact_rows.append(f'<dt>Email</dt><dd><a href="mailto:{html.escape(record["email"], quote=True)}">{html.escape(record["email"])}</a></dd>')
    if record.get("claim_url") and is_absolute_url(record["claim_url"]):
        claim_link = f'<a class="directory-call" href="{html.escape(record["claim_url"], quote=True)}">Revendiquer cette fiche</a>'
    else:
        claim_link = ""
    service_section = tag("section", tag("span", "SERVICES RENSEIGNÉS", **{"class": "directory-kicker"}) + tag("h2", "Services") + tag("ul", "".join(tag("li", html.escape(item)) for item in services), **{"class": "directory-services"})) if services else ""
    language_section = tag("section", tag("h2", "Langues") + tag("p", html.escape(", ".join(languages)))) if languages else ""
    review_summary = f'<p class="directory-copy"><strong>{html.escape(record["google_rating"])} / 5</strong> · {html.escape(record["google_review_count"])} avis</p>' if record.get("google_rating") and record.get("google_review_count") else ""
    review_cards = "".join(f'<article class="directory-review"><strong>{html.escape(str(review["author"]))}</strong><span aria-label="Note {review["rating"]} sur 5">{"★" * int(review["rating"])}</span><p>{html.escape(str(review["text"]))}</p></article>' for review in record.get("reviews", []))
    review_section = f'<section><span class="directory-kicker">AVIS</span><h2>Avis patients</h2>{review_summary}<div class="directory-reviews">{review_cards}</div></section>' if review_summary or review_cards else ""
    schema = json.dumps(schema_for(record, canonical), ensure_ascii=False).replace("</", "<\\/")
    practice_whatsapp_url = whatsapp_url(record)
    whatsapp_button = f'<a class="directory-whatsapp" href="{practice_whatsapp_url}" target="_blank" rel="noopener" aria-label="Contacter le cabinet sur WhatsApp">WhatsApp</a>' if practice_whatsapp_url else ""
    image_url = record.get("image_url", "")
    hero_image = f'<img class="directory-profile-image" src="{html.escape(image_url, quote=True)}" alt="{name}">' if is_absolute_url(image_url) or image_url.startswith("/uploads/directory/") else ""
    return (f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{description}">
  <link rel="canonical" href="{html.escape(canonical, quote=True)}">
  <script type="application/ld+json">{schema}</script>
  <link rel="stylesheet" href="/site-shell.css">
  <link rel="stylesheet" href="/directory.css">
  <style>body.directory-shell{{font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}}.directory-header,.directory-footer{{display:none}}.directory-hours-list{{display:grid;gap:6px}}.directory-hour-line{{display:block}}.directory-profile-image{{display:block;width:min(100%,640px);max-height:360px;margin:24px 0 0;border-radius:14px;object-fit:cover}}.directory-hero{{padding-top:174px}}@media(max-width:620px){{.directory-hero{{padding-top:112px}}}}</style>
</head>
<body class="directory-shell">
  {site_header_html()}
  <header class="directory-header"><div class="directory-container directory-site-nav"><a class="directory-brand" href="/">Cliniq<span>Pro</span></a><nav aria-label="Navigation principale"><a href="/">Accueil</a><a href="/fonctionnalites">Fonctionnalités</a><a href="/plans">Tarifs</a></nav></div></header>
  <main>
    <section class="directory-hero"><div class="directory-container"><h1>{name}</h1><p class="directory-copy">{html.escape(record['description'])}</p>{hero_image}<p><a class="directory-call" href="tel:{html.escape(record['phone'], quote=True)}">Appeler le cabinet</a></p></div></section>
    <section class="directory-content"><div class="directory-container directory-content-grid"><div class="directory-main"><section><span class="directory-kicker">À PROPOS</span><h2>{html.escape(record['specialty_name'])} à {html.escape(record['city_name'])}</h2><p class="directory-copy">{html.escape(record['specialty_intro'])}</p><p class="directory-copy">{html.escape(record['city_intro'])}</p></section>{service_section}{review_section}{language_section}</div><aside><section class="directory-card"><span class="directory-card-label">CONTACT ET LOCALISATION</span><dl>{''.join(contact_rows)}</dl></section><p class="directory-notice">Information last verified: {html.escape(record['last_verified'])}. Contact the practice directly to confirm services, hours, and availability.</p>{claim_link}</aside></div></section>
  </main>
  <footer class="directory-footer"><div class="directory-container directory-footer-grid"><div><a class="directory-brand" href="/">Cliniq<span>Pro</span></a><p>Solutions numériques pour cabinets médicaux au Maroc.</p></div><div><strong>CliniqPro</strong><a href="/fonctionnalites">Fonctionnalités</a><a href="/plans">Tarifs</a></div><div><strong>Informations</strong><a href="/mentions-legales">Mentions légales</a><a href="/politique-de-confidentialite">Confidentialité</a></div></div><div class="directory-container directory-footer-note">Les informations des fiches sont fournies à titre indicatif. Nous ne représentons pas ces établissements.</div></footer>
  {site_footer_html()}
  {whatsapp_button}
</body>
</html>""").replace("Information last verified:", "Informations vérifiées le").replace("Contact the practice directly to confirm services, hours, and availability.", "Contactez directement l’établissement pour confirmer les services, horaires et disponibilités.")


def render_listing_page(title: str, canonical: str, intro: str, practices: list[dict[str, str]], directory_name: str) -> str:
    items = "".join(
        f'<li><a href="/{html.escape(practice_path(record), quote=True)}">{html.escape(record["business_name"])}</a></li>'
        for record in sorted(practices, key=lambda record: record["business_name"].casefold())
    )
    return f"""<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)} | {html.escape(directory_name)}</title>
  <meta name="description" content="{html.escape(intro[:155], quote=True)}">
  <link rel="canonical" href="{html.escape(canonical, quote=True)}">
  <link rel="stylesheet" href="/directory.css">
</head>
<body class="directory-shell">
  <header class="directory-header"><div class="directory-container"><a class="directory-brand" href="/">{html.escape(directory_name)}</a></div></header>
  <main><section class="directory-hero"><div class="directory-container"><span class="directory-kicker">ANNUAIRE MÉDICAL</span><h1>{html.escape(title)}</h1><p class="directory-copy">{html.escape(intro)}</p></div></section><section class="directory-content"><div class="directory-container"><span class="directory-kicker">CABINETS RÉFÉRENCÉS</span><h2>Cabinets disponibles</h2><ul class="directory-services">{items}</ul></div></section></main>
  <footer class="directory-footer"><div class="directory-container">Listing information is provided for discovery. We do not represent these practices.</div></footer>
</body>
</html>"""


def read_records(csv_path: Path, cities: dict[str, dict[str, str]], specialties: dict[str, dict[str, str]]) -> list[dict[str, str]]:
    with csv_path.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        headers = set(reader.fieldnames or [])
        missing = REQUIRED_COLUMNS - headers
        if missing:
            raise ValueError(f"Missing required columns: {', '.join(sorted(missing))}")
        records = []
        seen_slugs: set[str] = set()
        for line, row in enumerate(reader, start=2):
            record = {key: clean(value) for key, value in row.items() if key}
            record["slug"] = slugify(record["slug"])
            missing_values = [key for key in REQUIRED_COLUMNS if not record.get(key)]
            if missing_values:
                raise ValueError(f"Row {line}: blank required field(s): {', '.join(sorted(missing_values))}")
            if record["slug"] in seen_slugs:
                raise ValueError(f"Row {line}: duplicate slug '{record['slug']}'")
            if record["city_slug"] not in cities:
                raise ValueError(f"Row {line}: city_slug '{record['city_slug']}' is not in the cities catalog")
            if record["specialty_slug"] not in specialties:
                raise ValueError(f"Row {line}: specialty_slug '{record['specialty_slug']}' is not in the specialties catalog")
            if record.get("website") and not is_absolute_url(record["website"]):
                raise ValueError(f"Row {line}: website must be blank or a full http(s) URL")
            if record.get("google_maps_url") and not is_absolute_url(record["google_maps_url"]):
                raise ValueError(f"Row {line}: google_maps_url must be blank or a full http(s) URL")
            if record.get("whatsapp_phone") and not moroccan_whatsapp_number(record["whatsapp_phone"]):
                raise ValueError(f"Row {line}: whatsapp_phone must be a Moroccan mobile number beginning with 6 or 7")
            if record.get("google_rating") or record.get("google_review_count"):
                try:
                    rating = float(record.get("google_rating") or "0")
                    review_count = int(record.get("google_review_count") or "-1")
                except ValueError as error:
                    raise ValueError(f"Row {line}: google_rating and google_review_count must be numbers") from error
                if not 1 <= rating <= 5 or review_count < 0:
                    raise ValueError(f"Row {line}: google_rating must be 1–5 and google_review_count cannot be negative")
            record["reviews"] = parse_reviews(record.get("reviews_json", ""), line)
            record["city_name"] = cities[record["city_slug"]]["name"]
            record["city_intro"] = cities[record["city_slug"]]["intro"]
            record["specialty_name"] = specialties[record["specialty_slug"]]["name"]
            record["specialty_intro"] = specialties[record["specialty_slug"]]["intro"]
            seen_slugs.add(record["slug"])
            records.append(record)
    return records


def read_json_records(json_path: Path, cities: dict[str, dict[str, str]], specialties: dict[str, dict[str, str]]) -> list[dict[str, str]]:
    """Read the unified practices registry, where each practice owns its reviews."""
    try:
        payload = json.loads(json_path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise ValueError(f"Practices registry not found: {json_path}") from error
    except json.JSONDecodeError as error:
        raise ValueError(f"Invalid practices registry JSON: {error.msg}") from error
    raw_records = payload.get("practices") if isinstance(payload, dict) else payload
    if not isinstance(raw_records, list):
        raise ValueError("Practices registry must contain a 'practices' array")

    records: list[dict[str, str]] = []
    seen_slugs: set[str] = set()
    for index, raw in enumerate(raw_records, start=1):
        if not isinstance(raw, dict):
            raise ValueError(f"Practice {index}: expected an object")
        record = {key: clean(str(value)) for key, value in raw.items() if isinstance(value, (str, int, float))}
        record["slug"] = slugify(record.get("slug") or record.get("business_name", ""))
        missing_values = [key for key in REQUIRED_COLUMNS if not record.get(key)]
        if missing_values:
            raise ValueError(f"Practice {index}: blank required field(s): {', '.join(sorted(missing_values))}")
        if record["slug"] in seen_slugs:
            raise ValueError(f"Practice {index}: duplicate slug '{record['slug']}'")
        if record["city_slug"] not in cities:
            raise ValueError(f"Practice {index}: unknown city_slug '{record['city_slug']}'")
        if record["specialty_slug"] not in specialties:
            raise ValueError(f"Practice {index}: unknown specialty_slug '{record['specialty_slug']}'")
        if record.get("website") and not is_absolute_url(record["website"]):
            raise ValueError(f"Practice {index}: website must be blank or a full http(s) URL")
        if record.get("google_maps_url") and not is_absolute_url(record["google_maps_url"]):
            raise ValueError(f"Practice {index}: google_maps_url must be blank or a full http(s) URL")
        if record.get("whatsapp_phone") and not moroccan_whatsapp_number(record["whatsapp_phone"]):
            raise ValueError(f"Practice {index}: whatsapp_phone must be a Moroccan mobile number beginning with 6 or 7")
        if record.get("google_rating") or record.get("google_review_count"):
            try:
                rating = float(record.get("google_rating") or "0")
                review_count = int(record.get("google_review_count") or "-1")
            except ValueError as error:
                raise ValueError(f"Practice {index}: google_rating and google_review_count must be numbers") from error
            if not 1 <= rating <= 5 or review_count < 0:
                raise ValueError(f"Practice {index}: google_rating must be 1-5 and google_review_count cannot be negative")
        reviews = raw.get("reviews", [])
        if not isinstance(reviews, list):
            raise ValueError(f"Practice {index}: reviews must be an array")
        record["reviews"] = []
        for review in reviews:
            if not isinstance(review, dict):
                raise ValueError(f"Practice {index}: each review must be an object")
            author, text = clean(str(review.get("author", ""))), clean(str(review.get("text", "")))
            try:
                rating = int(review.get("rating", 0))
            except (TypeError, ValueError) as error:
                raise ValueError(f"Practice {index}: review rating must be an integer") from error
            if not author or not text or rating not in {1, 2, 3, 4, 5}:
                raise ValueError(f"Practice {index}: each review needs author, text, and a 1-5 rating")
            record["reviews"].append({"author": author, "text": text, "rating": rating})
        record["city_name"] = cities[record["city_slug"]]["name"]
        record["city_intro"] = cities[record["city_slug"]]["intro"]
        record["specialty_name"] = specialties[record["specialty_slug"]]["name"]
        record["specialty_intro"] = specialties[record["specialty_slug"]]["intro"]
        seen_slugs.add(record["slug"])
        records.append(record)
    return records


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate static medical-practice directory pages from the unified JSON registry.")
    parser.add_argument("practices_file", type=Path, help="JSON registry containing a practices array")
    parser.add_argument("--output", type=Path, default=Path("generated-directory"), help="Output directory")
    parser.add_argument("--site-url", required=True, help="Published site URL, e.g. https://example.com")
    parser.add_argument("--directory-name", default="Medical practice directory")
    parser.add_argument("--sitemap-file", default="sitemap.xml", help="Sitemap filename relative to --output")
    parser.add_argument("--manifest-file", default="manifest.json", help="Manifest filename relative to --output")
    parser.add_argument("--cities-file", type=Path, default=Path("scripts/catalog/cities.json"), help="City catalog JSON")
    parser.add_argument("--specialties-file", type=Path, default=Path("scripts/catalog/specialties.json"), help="Specialty catalog JSON")
    args = parser.parse_args()
    site_url = args.site_url.rstrip("/")
    if not is_absolute_url(site_url):
        parser.error("--site-url must be a full http(s) URL")
    cities = load_taxonomy(args.cities_file, "city")
    specialties = load_taxonomy(args.specialties_file, "specialty")
    records = read_json_records(args.practices_file, cities, specialties)
    source_root = Path(__file__).resolve().parents[1]
    client_records = []
    for record in records:
        client_record = {key: value for key, value in record.items() if key != "reviews_json"}
        client_record["path"] = practice_path(record).rstrip("/")
        client_records.append(client_record)
    write_if_changed(
        source_root / "src" / "data" / "generatedDirectoryProfiles.js",
        "// Generated by scripts/generate_directory_pages.py. Do not edit manually.\n"
        f"export const directoryProfiles = {json.dumps(client_records, ensure_ascii=False, indent=2)};\n",
    )
    args.output.mkdir(parents=True, exist_ok=True)
    shell_styles = Path(__file__).resolve().parents[1] / "src" / "styles" / "index.css"
    write_if_changed(args.output / "site-shell.css", shell_styles.read_text(encoding="utf-8"))
    created = updated = unchanged = 0
    sitemap_urls: list[tuple[str, str]] = []
    for record in records:
        page_file = args.output / Path(practice_path(record)) / "index.html"
        existed = page_file.exists()
        status = write_if_changed(page_file, render_page(record, site_url, args.directory_name))
        if status == "unchanged":
            unchanged += 1
        elif existed:
            updated += 1
        else:
            created += 1
        sitemap_urls.append((page_url(record, site_url), record["last_verified"]))
    for city_slug in sorted({record["city_slug"] for record in records}):
        city_records = [record for record in records if record["city_slug"] == city_slug]
        city = cities[city_slug]
        status = write_if_changed(
            args.output / city_slug / "index.html",
            render_listing_page(f"Cabinets médicaux à {city['name']}", taxonomy_url(site_url, city_slug), city["intro"], city_records, args.directory_name),
        )
        created += status == "created"
        updated += status == "updated"
        unchanged += status == "unchanged"
        sitemap_urls.append((taxonomy_url(site_url, city_slug), max(record["last_verified"] for record in city_records)))
    for city_slug, specialty_slug in sorted({(record["city_slug"], record["specialty_slug"]) for record in records}):
        specialty_records = [record for record in records if record["city_slug"] == city_slug and record["specialty_slug"] == specialty_slug]
        city = cities[city_slug]
        specialty = specialties[specialty_slug]
        intro = f"{specialty['intro']} {city['intro']}"
        status = write_if_changed(
            args.output / city_slug / specialty_slug / "index.html",
            render_listing_page(f"{specialty['name']} à {city['name']}", taxonomy_url(site_url, city_slug, specialty_slug), intro, specialty_records, args.directory_name),
        )
        created += status == "created"
        updated += status == "updated"
        unchanged += status == "unchanged"
        sitemap_urls.append((taxonomy_url(site_url, city_slug, specialty_slug), max(record["last_verified"] for record in specialty_records)))
    sitemap = ["<?xml version=\"1.0\" encoding=\"UTF-8\"?>", '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    sitemap.extend(f"  <url><loc>{html.escape(url)}</loc><lastmod>{html.escape(lastmod)}</lastmod></url>" for url, lastmod in sitemap_urls)
    sitemap.append("</urlset>")
    sitemap_status = write_if_changed(args.output / args.sitemap_file, "\n".join(sitemap) + "\n")
    manifest = {
        "generated_at": date.today().isoformat(),
        "records": len(records),
        "practice_paths": sorted(practice_path(record) for record in records),
        "source_sha256": hashlib.sha256(args.practices_file.read_bytes()).hexdigest(),
    }
    manifest_status = write_if_changed(args.output / args.manifest_file, json.dumps(manifest, indent=2) + "\n")
    print(f"Directory sync complete: {created} created, {updated} updated, {unchanged} unchanged.")
    print(f"Sitemap: {sitemap_status}; manifest: {manifest_status}.")


if __name__ == "__main__":
    main()
