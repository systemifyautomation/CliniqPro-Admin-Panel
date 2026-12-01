-- Apply after 20261201_scrape_requests_and_activity_ownership.sql.
-- Preserve the requested cap alongside each scrape activity.
alter table public.scrape_requests
  add column if not exists max_places integer not null default 1000
  check (max_places between 1 and 1000);
