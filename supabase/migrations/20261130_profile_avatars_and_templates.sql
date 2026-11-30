-- Workspace-owned email and WhatsApp templates. The current UI keeps one
-- template per channel per team; the channel key leaves room for richer
-- template management without duplicating the table.
create table if not exists public.message_templates (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  channel text not null check (channel in ('email', 'whatsapp')),
  content text not null check (char_length(content) between 1 and 100000),
  is_html boolean not null default false,
  is_arabic boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint message_templates_team_channel_unique unique (team_id, channel),
  constraint message_templates_html_email_only check (channel = 'email' or is_html = false)
);

create index if not exists message_templates_team_channel_idx
  on public.message_templates (team_id, channel);

create or replace function public.set_message_template_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger message_templates_set_updated_at
before update on public.message_templates
for each row execute function public.set_message_template_updated_at();

alter table public.message_templates enable row level security;
revoke all on table public.message_templates from anon, authenticated;

-- Profile pictures are served with their stored public URL in Profiles.avatar_url.
-- Browser roles have no write policy; only the authenticated Worker uploads them.
alter table public."Profiles"
  add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-avatars',
  'profile-avatars',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
