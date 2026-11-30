-- Stores the coordinate object emitted by the n8n workflow, for example:
-- {"lat": 35.5800254, "lng": -5.3536951}
--
-- Keep the original coordinate pair together so the workflow can upsert the
-- value directly. The range check prevents malformed records from entering
-- the prospect registry and makes the data safe to use for future routing.
alter table public.prospects
  add column if not exists location jsonb;

alter table public.prospects
  drop constraint if exists prospects_location_coordinates_check;

alter table public.prospects
  add constraint prospects_location_coordinates_check
  check (
    location is null
    or (
      jsonb_typeof(location) = 'object'
      and case
        when jsonb_typeof(location -> 'lat') = 'number'
         and jsonb_typeof(location -> 'lng') = 'number'
        then (location ->> 'lat')::double precision between -90 and 90
         and (location ->> 'lng')::double precision between -180 and 180
        else false
      end
    )
  );

-- The index keeps per-team coordinate reads efficient while a route planner
-- selects the businesses to visit. Precise road routing can be added later
-- with a dedicated routing provider; this schema does not require PostGIS.
create index if not exists prospects_team_location_idx
  on public.prospects (team_id)
  where location is not null;
