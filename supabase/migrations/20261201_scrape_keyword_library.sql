alter table public.teams add column if not exists scrape_keywords jsonb not null default '[]'::jsonb;
alter table public.teams drop constraint if exists teams_scrape_keywords_is_array;
alter table public.teams add constraint teams_scrape_keywords_is_array check (jsonb_typeof(scrape_keywords) = 'array');
