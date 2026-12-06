-- QR Studio: dynamic QR redirect service
--
-- Design notes
-- * The browser never talks to Supabase. All access goes through the Next.js
--   API using the server-only secret key, so RLS is enabled with *no*
--   policies: the anon and authenticated roles can't read or write anything.
-- * Guests manage their codes with a random management token. Only its
--   SHA-256 hash is stored, so a database leak doesn't reveal the tokens.
-- * No personal data is stored: no IPs, user agents or locations. Scans are
--   an aggregate counter plus the time of the most recent scan.

create table if not exists public.dynamic_links (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique
                   check (slug ~ '^[A-Za-z0-9]{6,12}$'),
  destination      text not null
                   check (char_length(destination) <= 2048 and destination ~* '^https?://'),
  title            text not null default ''
                   check (char_length(title) <= 80),
  token_hash       text not null
                   check (token_hash ~ '^[0-9a-f]{64}$'),
  disabled         boolean not null default false,
  scan_count       bigint not null default 0,
  last_scanned_at  timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on table public.dynamic_links is
  'Editable redirect targets for QR Studio dynamic QR codes. Accessed only by the server.';

create table if not exists public.rate_limits (
  bucket       text primary key check (char_length(bucket) <= 200),
  window_start timestamptz not null default now(),
  hits         integer not null default 0
);

comment on table public.rate_limits is
  'Fixed-window counters keyed by an HMAC of the client address (never the raw IP).';

alter table public.dynamic_links enable row level security;
alter table public.rate_limits  enable row level security;

revoke all on public.dynamic_links from anon, authenticated;
revoke all on public.rate_limits  from anon, authenticated;

-- Keep updated_at honest.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists dynamic_links_touch on public.dynamic_links;
create trigger dynamic_links_touch
  before update of destination, title, disabled on public.dynamic_links
  for each row execute function public.touch_updated_at();

-- Resolve a slug for a scan and count it, atomically, in one round trip.
create or replace function public.resolve_dynamic_link(p_slug text)
returns table (destination text, disabled boolean)
language sql
set search_path = ''
as $$
  update public.dynamic_links
     set scan_count = scan_count + 1,
         last_scanned_at = now()
   where slug = p_slug
  returning dynamic_links.destination, dynamic_links.disabled;
$$;

-- Fixed-window rate limiter. Returns true when the request is allowed.
create or replace function public.rate_limit_hit(p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits as rl (bucket, window_start, hits)
       values (p_bucket, now(), 1)
  on conflict (bucket) do update
     set hits = case
                  when rl.window_start < now() - make_interval(secs => p_window_seconds) then 1
                  else rl.hits + 1
                end,
         window_start = case
                  when rl.window_start < now() - make_interval(secs => p_window_seconds) then now()
                  else rl.window_start
                end
  returning hits into v_hits;

  -- Opportunistic cleanup of stale buckets.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  return v_hits <= p_limit;
end;
$$;

revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.resolve_dynamic_link(text) from public, anon, authenticated;
revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.resolve_dynamic_link(text) to service_role;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;
grant select, insert, update, delete on public.dynamic_links to service_role;
grant select, insert, update, delete on public.rate_limits to service_role;
