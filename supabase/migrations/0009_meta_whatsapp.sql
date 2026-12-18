-- Teddy K Books — 0009: Meta WhatsApp Cloud API alongside Twilio.
-- Adds Meta message ids, reply delivery status tracking and a status table.
-- Grants are included (authenticated + service_role, never anon).
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. whatsapp_messages: provider, Meta message id and reply tracking.
--    Twilio rows keep working unchanged (provider defaults to 'twilio').
-- ---------------------------------------------------------------------------
alter table public.whatsapp_messages alter column twilio_message_sid drop not null;

alter table public.whatsapp_messages add column if not exists provider text not null default 'twilio';
alter table public.whatsapp_messages add column if not exists meta_message_id text;
alter table public.whatsapp_messages add column if not exists reply_message_id text;
alter table public.whatsapp_messages add column if not exists reply_status text;

alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_provider_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_provider_check
  check (provider in ('twilio', 'meta'));

alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_source_id_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_source_id_check
  check (twilio_message_sid is not null or meta_message_id is not null);

alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_reply_status_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_reply_status_check
  check (reply_status is null or reply_status in ('sent', 'delivered', 'read', 'failed'));

-- Unique Meta message id: repeated webhook deliveries insert nothing.
-- (A full unique index: NULLs stay distinct for Twilio rows.)
create unique index if not exists whatsapp_messages_meta_message_id_key
  on public.whatsapp_messages (meta_message_id);

create index if not exists whatsapp_messages_reply_message_idx
  on public.whatsapp_messages (reply_message_id)
  where reply_message_id is not null;

-- ---------------------------------------------------------------------------
-- 2. Delivery status events from Meta (sent / delivered / read / failed).
--    Written only by the webhook (service_role); owners can read statuses for
--    replies to their own business's messages.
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

-- ---------------------------------------------------------------------------
-- 3. Grants (never anon).
-- ---------------------------------------------------------------------------
grant select on public.whatsapp_message_statuses to authenticated;
grant all on public.whatsapp_message_statuses to service_role;
