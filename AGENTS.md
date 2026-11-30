# Scraping.ma operations rules

- Follow `SKILL.md` for visual and component consistency.
- This folder must stay runnable independently of the parent repository.
- `data/practices.json` is the sole practice registry: each practice owns its reviews and media.
- Keep webhook URLs in `.env.local`; never commit credentials or real URLs.
- Do not add a live scraper or follow-up sender without approved source, consent, rate-limit, and destination rules.
