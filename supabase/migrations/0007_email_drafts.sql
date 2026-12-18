-- Teddy K Books — 0007: email drafts, document-version approval and sending
-- attempts (brief 4.6.3, used by invoice emails and later pay statements).
-- Grants are included (see CLAUDE.md): authenticated + service_role, never anon.
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. email_drafts: a prepared email tied to one exact document version
--    (pdf_sha256), recipient and content. Draft → approved → queued → sent →
--    delivered / failed; cancelled, superseded and expired are terminal.
--    ref: I-001… for invoices, P-001… for pay statements.
-- ---------------------------------------------------------------------------
create table if not exists public.email_drafts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  kind text not null check (kind in ('invoice', 'pay_statement')),
  related_id uuid not null,
  ref text not null,
  status text not null default 'draft' check (status in (
    'draft', 'approved', 'queued', 'sent', 'delivered', 'failed', 'uncertain',
    'cancelled', 'superseded', 'expired'
  )),
  recipient_email text not null,
  subject text not null,
  body_text text not null,
  pdf_sha256 text not null,
  approved_at timestamptz,
  cancelled_at timestamptz,
  expires_at timestamptz not null default now() + interval '24 hours',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, ref)
);

create index if not exists email_drafts_business_related_idx
  on public.email_drafts (business_id, kind, related_id);

drop trigger if exists email_drafts_set_updated_at on public.email_drafts;
create trigger email_drafts_set_updated_at
  before update on public.email_drafts
  for each row execute function public.set_updated_at();

alter table public.email_drafts enable row level security;

drop policy if exists "email_drafts_own" on public.email_drafts;
create policy "email_drafts_own" on public.email_drafts
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = email_drafts.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = email_drafts.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 2. outbound_emails: one row per send attempt. The idempotency key (the
--    draft id) is unique so a repeated SEND can never send twice; it is also
--    passed to Resend as the Idempotency-Key header.
--    status: queued (claimed) → sent (provider accepted) → delivered / failed;
--    uncertain = network/5xx outcome unknown, never retried automatically.
-- ---------------------------------------------------------------------------
create table if not exists public.outbound_emails (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  draft_id uuid references public.email_drafts (id) on delete set null,
  kind text not null check (kind in ('invoice', 'pay_statement')),
  related_id uuid not null,
  idempotency_key text not null unique,
  recipient_email text not null,
  subject text not null,
  status text not null default 'queued'
    check (status in ('queued', 'sent', 'delivered', 'failed', 'uncertain')),
  provider_message_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists outbound_emails_one_per_draft
  on public.outbound_emails (draft_id) where draft_id is not null;
create index if not exists outbound_emails_provider_idx
  on public.outbound_emails (provider_message_id);
create index if not exists outbound_emails_business_idx
  on public.outbound_emails (business_id, created_at desc);

drop trigger if exists outbound_emails_set_updated_at on public.outbound_emails;
create trigger outbound_emails_set_updated_at
  before update on public.outbound_emails
  for each row execute function public.set_updated_at();

alter table public.outbound_emails enable row level security;

drop policy if exists "outbound_emails_select_own" on public.outbound_emails;
create policy "outbound_emails_select_own" on public.outbound_emails
  for select to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = outbound_emails.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 3. Grants (never anon).
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.email_drafts to authenticated;
grant select on public.outbound_emails to authenticated;

grant all on public.email_drafts to service_role;
grant all on public.outbound_emails to service_role;
