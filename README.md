# Scraping.ma Directory Operations

Standalone internal CRM for practice outreach: contact queues, follow-ups, demos, and conversion tracking.

Directory profiles, the scraped-practice registry, n8n scrape webhooks, and generated directory pages live in the main Scraping.ma app. This workspace must not own or duplicate them.

The main app's scraper synchronization is append-only: a practice already present in `data/practices.json` is ignored rather than updated.
