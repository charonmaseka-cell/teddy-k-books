-- Teddy K Books — 0010: Meta WhatsApp Cloud API is the only WhatsApp provider.
-- Forward migration: replaces the Twilio-specific column with one
-- provider-neutral message id used for deduplication, keeping existing rows
-- and their dedup values. Builds on 0009; safe to run more than once.
-- Grants are unchanged (the new column lives on an existing table with RLS
-- and grants to authenticated and service_role, never anon).

-- 1. Ensure the Meta columns exist (in case 0009 was not applied yet).
alter table public.whatsapp_messages add column if not exists provider text not null default 'twilio';
alter table public.whatsapp_messages add column if not exists meta_message_id text;
alter table public.whatsapp_messages add column if not exists reply_message_id text;
alter table public.whatsapp_messages add column if not exists reply_status text;

-- 2. Add the single deduplication id and backfill it from existing data:
--    Meta rows keep their wamid, older Twilio rows keep their MessageSid.
alter table public.whatsapp_messages add column if not exists provider_message_id text;

update public.whatsapp_messages
set provider_message_id = coalesce(meta_message_id, twilio_message_sid)
where provider_message_id is null;

alter table public.whatsapp_messages alter column provider_message_id set not null;

-- 3. Drop the Twilio-specific column and the transitional Meta column.
alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_source_id_check;
drop index if exists whatsapp_messages_meta_message_id_key;
alter table public.whatsapp_messages drop column if exists meta_message_id;
alter table public.whatsapp_messages drop column if exists twilio_message_sid;

-- 4. Deduplicate on provider_message_id and record the provider default.
create unique index if not exists whatsapp_messages_provider_message_id_key
  on public.whatsapp_messages (provider_message_id);

alter table public.whatsapp_messages alter column provider set default 'meta';

alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_provider_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_provider_check
  check (provider in ('twilio', 'meta'));

alter table public.whatsapp_messages drop constraint if exists whatsapp_messages_reply_status_check;
alter table public.whatsapp_messages add constraint whatsapp_messages_reply_status_check
  check (reply_status is null or reply_status in ('sent', 'delivered', 'read', 'failed'));

-- whatsapp_message_statuses (from 0009) already uses provider_message_id.
