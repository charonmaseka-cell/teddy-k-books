-- Teddy K Books — 0006: WhatsApp linking, inbound messages and receipt drafts.
-- Brief 4.6.1 / 4.6.2. Grants are included (see CLAUDE.md): authenticated +
-- service_role, never anon. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. Link codes: created in Settings by the signed-in owner, single-use,
--    expire after 10 minutes. The owner sends "LINK <code>" from WhatsApp.
-- ---------------------------------------------------------------------------
create table if not exists public.whatsapp_link_codes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  code text not null check (code ~ '^[0-9]{6}$'),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists whatsapp_link_codes_business_idx
  on public.whatsapp_link_codes (business_id);
create index if not exists whatsapp_link_codes_phone_idx
  on public.whatsapp_link_codes (phone_e164);

alter table public.whatsapp_link_codes enable row level security;

drop policy if exists "whatsapp_link_codes_own" on public.whatsapp_link_codes;
create policy "whatsapp_link_codes_own" on public.whatsapp_link_codes
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = whatsapp_link_codes.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = whatsapp_link_codes.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 2. Linked numbers: one active business per number and one active number
--    per business for the MVP.
-- ---------------------------------------------------------------------------
create table if not exists public.whatsapp_links (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  status text not null default 'active' check (status in ('active', 'revoked')),
  linked_at timestamptz not null default now(),
  revoked_at timestamptz
);

create unique index if not exists whatsapp_links_one_active_per_phone
  on public.whatsapp_links (phone_e164) where status = 'active';
create unique index if not exists whatsapp_links_one_active_per_business
  on public.whatsapp_links (business_id) where status = 'active';

alter table public.whatsapp_links enable row level security;

drop policy if exists "whatsapp_links_own" on public.whatsapp_links;
create policy "whatsapp_links_own" on public.whatsapp_links
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = whatsapp_links.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = whatsapp_links.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 3. Inbound WhatsApp messages: Twilio MessageSid is unique so a repeated
--    webhook delivery can never create a second record or repeat an action.
--    Written only by the webhook (service_role); owners can read their own.
-- ---------------------------------------------------------------------------
create table if not exists public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses (id) on delete set null,
  twilio_message_sid text not null unique,
  from_e164 text not null,
  to_e164 text,
  body text,
  num_media integer not null default 0,
  status text not null default 'received'
    check (status in ('received', 'processing', 'done', 'ignored', 'failed')),
  error text,
  reply_text text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists whatsapp_messages_business_idx
  on public.whatsapp_messages (business_id, created_at desc);

alter table public.whatsapp_messages enable row level security;

drop policy if exists "whatsapp_messages_select_own" on public.whatsapp_messages;
create policy "whatsapp_messages_select_own" on public.whatsapp_messages
  for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = whatsapp_messages.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 4. Receipt drafts (R-001 …): private, business-scoped, expire after 24h.
--    Nothing becomes an expense until the owner replies SAVE R-###.
-- ---------------------------------------------------------------------------
create table if not exists public.receipt_drafts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  ref text not null,
  status text not null default 'open'
    check (status in ('open', 'saved', 'cancelled', 'expired')),
  date date,
  vendor text,
  amount numeric(12, 2),
  currency text not null default 'USD',
  category public.expense_category not null default 'other',
  needs_clarification boolean not null default false,
  duplicate_expense_id uuid references public.expenses (id) on delete set null,
  duplicate_kind text check (duplicate_kind is null or duplicate_kind in ('file', 'similar')),
  source_file text,
  file_hash text,
  media_path text,
  media_type text,
  saved_expense_id uuid references public.expenses (id) on delete set null,
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, ref)
);

create index if not exists receipt_drafts_business_status_idx
  on public.receipt_drafts (business_id, status, expires_at);

drop trigger if exists receipt_drafts_set_updated_at on public.receipt_drafts;
create trigger receipt_drafts_set_updated_at
  before update on public.receipt_drafts
  for each row execute function public.set_updated_at();

alter table public.receipt_drafts enable row level security;

drop policy if exists "receipt_drafts_own" on public.receipt_drafts;
create policy "receipt_drafts_own" on public.receipt_drafts
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = receipt_drafts.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = receipt_drafts.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 5. Grants (never anon).
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.whatsapp_link_codes to authenticated;
grant select, insert, update, delete on public.whatsapp_links to authenticated;
grant select on public.whatsapp_messages to authenticated;
grant select, insert, update, delete on public.receipt_drafts to authenticated;

grant all on public.whatsapp_link_codes to service_role;
grant all on public.whatsapp_links to service_role;
grant all on public.whatsapp_messages to service_role;
grant all on public.receipt_drafts to service_role;
