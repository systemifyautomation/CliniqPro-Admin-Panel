-- Aggregate only; the Worker first resolves the profile path from a prospect
-- belonging to the signed-in user's active workspace. No raw event data leaves
-- the database. This function is callable only by the server's service role.
create or replace function public.practice_profile_kpis(profile_path text)
returns jsonb
language sql
stable
set search_path = pg_catalog, public
as $$
  select jsonb_build_object(
    'views', count(*) filter (where event_name = 'page_view' and occurred_at >= now() - interval '30 days'),
    'previous_views', count(*) filter (where event_name = 'page_view' and occurred_at < now() - interval '30 days'),
    'estimated_visitors', count(distinct ip_hash) filter (where event_name = 'page_view' and occurred_at >= now() - interval '30 days'),
    'views_with_visitor_id', count(*) filter (where event_name = 'page_view' and occurred_at >= now() - interval '30 days' and ip_hash is not null),
    'call_clicks', count(*) filter (where event_name = 'click_to_call' and occurred_at >= now() - interval '30 days'),
    'whatsapp_opens', count(*) filter (where event_name = 'whatsapp_opened' and occurred_at >= now() - interval '30 days'),
    'form_starts', count(*) filter (where event_name = 'form_started' and occurred_at >= now() - interval '30 days')
  )
  from public.practice_profile_events
  where practice_path = profile_path
    and occurred_at >= now() - interval '60 days'
    and occurred_at <= now();
$$;

revoke all on function public.practice_profile_kpis(text) from public, anon, authenticated;
grant execute on function public.practice_profile_kpis(text) to service_role;

-- The public tracker writes paths without leading/trailing slashes.
create index if not exists practice_profile_events_path_occurred_idx
  on public.practice_profile_events (practice_path, occurred_at desc);
