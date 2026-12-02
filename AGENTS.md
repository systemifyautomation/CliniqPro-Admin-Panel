# Scraping.ma operations rules

- Follow `SKILL.md` for visual and component consistency.
- This folder must stay runnable independently of the parent repository.
- Supabase is the sole prospect registry; retrieve prospects through the server-side GET endpoint.
- Keep webhook URLs in `.env.local`; never commit credentials or real URLs.
- Do not add a live scraper or follow-up sender without approved source, consent, rate-limit, and destination rules.
