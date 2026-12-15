-- Teddy K Books — initial schema (BRIEF.md section 7).
-- Every table has row-level security: a signed-in user sees only rows that
-- belong to a business they own.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.legal_structure as enum (
  'sole_proprietorship',
  'llc',
  'corporation',
  'general_partnership',
  'limited_partnership'
);

create type public.tax_treatment as enum (
  'schedule_c',
  'partnership',
  's_corp',
  'c_corp'
);

create type public.estimated_tax_answer as enum ('yes', 'no', 'not_sure');

create type public.payroll_filing as enum ('941_quarterly', '944_annual');

create type public.deposit_schedule as enum ('monthly', 'semiweekly');

create type public.sales_tax_frequency as enum ('monthly', 'quarterly', 'annual');

create type public.invoice_status as enum ('draft', 'sent', 'paid', 'overdue');

create type public.expense_category as enum (
  'advertising',
  'car_truck',
  'contract_labor',
  'insurance',
  'legal_professional',
  'office',
  'rent',
  'supplies',
  'travel',
  'meals',
  'utilities',
  'other'
);

create type public.obligation_status_value as enum ('upcoming', 'done');

-- ---------------------------------------------------------------------------
-- businesses — the onboarding profile (BRIEF.md 4.1)
-- ---------------------------------------------------------------------------

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  state text not null check (state ~ '^[A-Z]{2}$'),

  -- item 2 and item 3 are stored separately on purpose: an LLC can be taxed as an S corp.
  legal_structure public.legal_structure not null,
  tax_treatment public.tax_treatment not null,

  -- item 4: null when the question is hidden (C corporations).
  owner_estimated_tax public.estimated_tax_answer,

  -- item 5
  has_employees boolean not null default false,
  uses_payroll_provider boolean,
  payroll_filing public.payroll_filing,
  deposit_schedule public.deposit_schedule,

  -- item 6
  pays_contractors boolean not null default false,

  -- item 7
  collects_sales_tax boolean not null default false,
  sales_tax_frequency public.sales_tax_frequency,

  -- item 8 (Texas only; null for other states)
  tx_revenue_above_threshold boolean,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index businesses_owner_id_idx on public.businesses (owner_id);

-- ---------------------------------------------------------------------------
-- customers
-- ---------------------------------------------------------------------------

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  email text,
  address text,
  created_at timestamptz not null default now()
);

create index customers_business_id_idx on public.customers (business_id);

-- ---------------------------------------------------------------------------
-- invoices + invoice_lines
-- ---------------------------------------------------------------------------

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete restrict,
  number text not null,
  issue_date date not null,
  due_date date not null,
  status public.invoice_status not null default 'draft',
  subtotal numeric(12, 2) not null default 0,
  total numeric(12, 2) not null default 0,
  created_at timestamptz not null default now(),
  unique (business_id, number)
);

create index invoices_business_id_idx on public.invoices (business_id);
create index invoices_customer_id_idx on public.invoices (customer_id);

create table public.invoice_lines (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  description text not null,
  quantity numeric(12, 2) not null default 1,
  unit_price numeric(12, 2) not null default 0,
  amount numeric(12, 2) not null default 0,
  position integer not null default 0
);

create index invoice_lines_invoice_id_idx on public.invoice_lines (invoice_id);

-- ---------------------------------------------------------------------------
-- payments
-- ---------------------------------------------------------------------------

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  date date not null,
  amount numeric(12, 2) not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index payments_invoice_id_idx on public.payments (invoice_id);

-- ---------------------------------------------------------------------------
-- expenses
-- ---------------------------------------------------------------------------

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  date date not null,
  vendor text not null,
  amount numeric(12, 2) not null,
  category public.expense_category not null default 'other',
  source_file text,
  file_hash text,
  extracted_by_ai boolean not null default false,
  confirmed boolean not null default false,
  linked_expense_id uuid references public.expenses (id) on delete set null,
  created_at timestamptz not null default now()
);

create index expenses_business_id_idx on public.expenses (business_id);
create index expenses_file_hash_idx on public.expenses (business_id, file_hash);
create index expenses_amount_date_idx on public.expenses (business_id, amount, date);

-- ---------------------------------------------------------------------------
-- obligation_status — user ticks and date overrides. Obligations themselves
-- are computed by lib/compliance and never stored.
-- ---------------------------------------------------------------------------

create table public.obligation_status (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  obligation_key text not null,
  period text not null,
  status public.obligation_status_value not null default 'upcoming',
  done_at timestamptz,
  override_date date,
  unique (business_id, obligation_key, period)
);

create index obligation_status_business_id_idx on public.obligation_status (business_id);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.businesses enable row level security;
alter table public.customers enable row level security;
alter table public.invoices enable row level security;
alter table public.invoice_lines enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.obligation_status enable row level security;

-- businesses: the owner, and only the owner.

create policy "businesses_select_own" on public.businesses
  for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "businesses_insert_own" on public.businesses
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy "businesses_update_own" on public.businesses
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "businesses_delete_own" on public.businesses
  for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Tables keyed by business_id.

create policy "customers_all_own" on public.customers
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = customers.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = customers.business_id and b.owner_id = (select auth.uid())
  ));

create policy "invoices_all_own" on public.invoices
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = invoices.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = invoices.business_id and b.owner_id = (select auth.uid())
  ));

create policy "expenses_all_own" on public.expenses
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = expenses.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = expenses.business_id and b.owner_id = (select auth.uid())
  ));

create policy "obligation_status_all_own" on public.obligation_status
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = obligation_status.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = obligation_status.business_id and b.owner_id = (select auth.uid())
  ));

-- Tables keyed by invoice_id.

create policy "invoice_lines_all_own" on public.invoice_lines
  for all to authenticated
  using (exists (
    select 1
    from public.invoices i
    join public.businesses b on b.id = i.business_id
    where i.id = invoice_lines.invoice_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1
    from public.invoices i
    join public.businesses b on b.id = i.business_id
    where i.id = invoice_lines.invoice_id and b.owner_id = (select auth.uid())
  ));

create policy "payments_all_own" on public.payments
  for all to authenticated
  using (exists (
    select 1
    from public.invoices i
    join public.businesses b on b.id = i.business_id
    where i.id = payments.invoice_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1
    from public.invoices i
    join public.businesses b on b.id = i.business_id
    where i.id = payments.invoice_id and b.owner_id = (select auth.uid())
  ));
