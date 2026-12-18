-- Teddy K Books — 0008: simple pay-statement generator (brief 4.6.4).
-- Formats employer-supplied payroll figures only. Grants are included (see
-- CLAUDE.md): authenticated + service_role, never anon. Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. Saved payroll employees (name, reference, email for sending statements).
-- ---------------------------------------------------------------------------
create table if not exists public.payroll_employees (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  name text not null,
  employee_ref text not null,
  email text,
  created_at timestamptz not null default now()
);

create index if not exists payroll_employees_business_idx
  on public.payroll_employees (business_id);

alter table public.payroll_employees enable row level security;

drop policy if exists "payroll_employees_own" on public.payroll_employees;
create policy "payroll_employees_own" on public.payroll_employees
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = payroll_employees.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = payroll_employees.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 2. Pay statements: employer-supplied figures in integer cents.
--    net pay = gross earnings - employee deductions (checked in app code).
--    status stays 'draft' until the statement email is approved and sent.
-- ---------------------------------------------------------------------------
create table if not exists public.pay_statements (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  employee_id uuid not null references public.payroll_employees (id) on delete restrict,
  ref text not null,
  pay_period_start date not null,
  pay_period_end date not null,
  payment_date date not null,
  hours numeric(8, 2),
  hourly_rate_cents bigint check (hourly_rate_cents is null or hourly_rate_cents >= 0),
  gross_cents bigint not null check (gross_cents > 0),
  total_deductions_cents bigint not null default 0 check (total_deductions_cents >= 0),
  net_cents bigint not null check (net_cents >= 0),
  deductions_complete boolean not null default false,
  ytd_gross_cents bigint,
  ytd_deductions_cents bigint,
  ytd_net_cents bigint,
  status text not null default 'draft'
    check (status in ('draft', 'approved', 'sent', 'cancelled')),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, ref),
  check (pay_period_end >= pay_period_start)
);

create index if not exists pay_statements_business_idx
  on public.pay_statements (business_id, created_at desc);

drop trigger if exists pay_statements_set_updated_at on public.pay_statements;
create trigger pay_statements_set_updated_at
  before update on public.pay_statements
  for each row execute function public.set_updated_at();

alter table public.pay_statements enable row level security;

drop policy if exists "pay_statements_own" on public.pay_statements;
create policy "pay_statements_own" on public.pay_statements
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = pay_statements.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = pay_statements.business_id and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 3. Individually labelled earnings and deduction lines (integer cents).
-- ---------------------------------------------------------------------------
create table if not exists public.pay_statement_lines (
  id uuid primary key default gen_random_uuid(),
  statement_id uuid not null references public.pay_statements (id) on delete cascade,
  kind text not null check (kind in ('earning', 'deduction')),
  label text not null,
  amount_cents bigint not null check (amount_cents >= 0),
  position integer not null default 0
);

create index if not exists pay_statement_lines_statement_idx
  on public.pay_statement_lines (statement_id);

alter table public.pay_statement_lines enable row level security;

drop policy if exists "pay_statement_lines_own" on public.pay_statement_lines;
create policy "pay_statement_lines_own" on public.pay_statement_lines
  for all to authenticated
  using (exists (
    select 1
    from public.pay_statements s
    join public.businesses b on b.id = s.business_id
    where s.id = pay_statement_lines.statement_id
      and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1
    from public.pay_statements s
    join public.businesses b on b.id = s.business_id
    where s.id = pay_statement_lines.statement_id
      and b.owner_id = (select auth.uid())
  ));

-- ---------------------------------------------------------------------------
-- 4. Grants (never anon).
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on public.payroll_employees to authenticated;
grant select, insert, update, delete on public.pay_statements to authenticated;
grant select, insert, update, delete on public.pay_statement_lines to authenticated;

grant all on public.payroll_employees to service_role;
grant all on public.pay_statements to service_role;
grant all on public.pay_statement_lines to service_role;
