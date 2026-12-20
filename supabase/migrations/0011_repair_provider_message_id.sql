-- Teddy K Books — 0011: safe forward repair for Meta-only whatsapp_messages.
--
-- Fixes the rerun failure of 0010_meta_only_whatsapp.sql (42703: column
-- "twilio_message_sid" does not exist): the old body referenced the legacy
-- column unconditionally, so rerunning it after the column was dropped failed.
--
-- Safe for every schema state:
--   * original   — Twilio-era table (twilio_message_sid, no Meta columns)
--   * partial    — 0009 applied, or 0010 stopped part-way (some columns/constraints missing)
--   * migrated   — old 0010 already ran (legacy columns dropped)
-- and safe to run repeatedly. Existing provider_message_id values and all
-- message rows are preserved. Legacy ids are read only when those columns
-- actually exist (guarded dynamic SQL). No ids are invented, the removed
-- Twilio column is never recreated, and RLS, policies and grants are kept.

-- ---------------------------------------------------------------------------
-- 1. Ensure the Meta columns exist (never the removed Twilio column).
-- ---------------------------------------------------------------------------
alter table public.whatsapp_messages add column if not exists provider text;
alter table public.whatsapp_messages add column if not exists provider_message_id text;
alter table public.whatsapp_messages add column if not exists reply_message_id text;
alter table public.whatsapp_messages add column if not exists reply_status text;

-- ---------------------------------------------------------------------------
-- 2. Backfill provider_message_id only from columns that actually exist.
--    Meta message ids are used first; legacy Twilio ids fill any remaining
--    nulls. Rows that already have a provider_message_id are never changed.
-- ---------------------------------------------------------------------------
do $$
declare
  has_meta boolean;
  has_twilio boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'whatsapp_messages'
      and column_name = 'meta_message_id'
  ) into has_meta;

  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'whatsapp_messages'
      and column_name = 'twilio_message_sid'
  ) into has_twilio;

  if has_meta then
    execute 'update public.whatsapp_messages
             set provider_message_id = meta_message_id
             where provider_message_id is null and meta_message_id is not null';
    execute 'update public.whatsapp_messages
             set provider = ''meta''
             where provider is null and provider_message_id = meta_message_id';
  end if;

  if has_twilio then
    execute 'update public.whatsapp_messages
             set provider_message_id = twilio_message_sid
             where provider_message_id is null and twilio_message_sid is not null';
    execute 'update public.whatsapp_messages
             set provider = ''twilio''
             where provider is null and provider_message_id = twilio_message_sid';
  end if;
end $$;

update public.whatsapp_messages set provider = 'meta' where provider is null;

-- ---------------------------------------------------------------------------
-- 3. Pre-flight checks before enforcing constraints: unresolved nulls and
--    duplicate ids abort with a clear message instead of inventing ids or
--    deleting rows.
-- ---------------------------------------------------------------------------
do $$
declare
  null_count bigint;
  dup_count bigint;
begin
  select count(*) into null_count
  from public.whatsapp_messages
  where provider_message_id is null;

  if null_count > 0 then
    raise exception 'whatsapp_messages: % row(s) have no provider_message_id. No ids are invented; resolve these rows before enforcing the constraints.', null_count;
  end if;

  select count(*) into dup_count
  from (
    select provider_message_id
    from public.whatsapp_messages
    group by provider_message_id
    having count(*) > 1
  ) duplicates;

  if dup_count > 0 then
    raise exception 'whatsapp_messages: % duplicate provider_message_id value(s) found. Resolve the duplicates before enforcing the unique index.', dup_count;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Enforce the single deduplication id and the provider default.
-- ---------------------------------------------------------------------------
alter table public.whatsapp_messages alter column provider_message_id set not null;
alter table public.whatsapp_messages alter column provider set default 'meta';
alter table public.whatsapp_messages alter column provider set not null;

-- ---------------------------------------------------------------------------
-- 5. Drop transitional / legacy columns only where they still exist.
-- ---------------------------------------------------------------------------
alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_source_id_check;
drop index if exists public.whatsapp_messages_meta_message_id_key;
alter table public.whatsapp_messages drop column if exists meta_message_id;
alter table public.whatsapp_messages drop column if exists twilio_message_sid;

-- ---------------------------------------------------------------------------
-- 6. Unique dedup index and lookup index.
-- ---------------------------------------------------------------------------
create unique index if not exists whatsapp_messages_provider_message_id_key
  on public.whatsapp_messages (provider_message_id);

create index if not exists whatsapp_messages_reply_message_idx
  on public.whatsapp_messages (reply_message_id)
  where reply_message_id is not null;

-- ---------------------------------------------------------------------------
-- 7. Check constraints (dropped and re-added so reruns are repeatable).
-- ---------------------------------------------------------------------------
alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_provider_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_provider_check
  check (provider in ('twilio', 'meta'));

alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_reply_status_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_reply_status_check
  check (reply_status is null or reply_status in ('sent', 'delivered', 'read', 'failed'));

-- ---------------------------------------------------------------------------
-- 8. RLS and grants preserved (authenticated + service_role, never anon).
-- ---------------------------------------------------------------------------
alter table public.whatsapp_messages enable row level security;
grant select on public.whatsapp_messages to authenticated;
grant all on public.whatsapp_messages to service_role;

-- ---------------------------------------------------------------------------
-- 9. Delivery status table (from 0009) must exist for Meta status events.
--    Created only if missing; RLS policy and grants kept in place.
-- ---------------------------------------------------------------------------
create table if not exists public.whatsapp_message_statuses (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'meta' check (provider in ('twilio', 'meta')),
  provider_message_id text not null,
  status text not null check (status in ('sent', 'delivered', 'read', 'failed')),
  recipient_e164 text,
  error text,
  occurred_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, provider_message_id, status)
);

create index if not exists whatsapp_message_statuses_message_idx
  on public.whatsapp_message_statuses (provider, provider_message_id);

alter table public.whatsapp_message_statuses enable row level security;

drop policy if exists "whatsapp_message_statuses_select_own" on public.whatsapp_message_statuses;
create policy "whatsapp_message_statuses_select_own" on public.whatsapp_message_statuses
  for select to authenticated
  using (exists (
    select 1
    from public.whatsapp_messages m
    join public.businesses b on b.id = m.business_id
    where m.reply_message_id = whatsapp_message_statuses.provider_message_id
      and b.owner_id = (select auth.uid())
  ));

grant select on public.whatsapp_message_statuses to authenticated;
grant all on public.whatsapp_message_statuses to service_role;
