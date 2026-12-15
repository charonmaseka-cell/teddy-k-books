-- Teddy K Books — 0002: same-business references, one business per owner,
-- updated_at trigger, and invoice-PDF details on businesses.
-- Run after 0001_init.sql.

-- ---------------------------------------------------------------------------
-- 1. Cross-table references must stay inside the same business.
-- ---------------------------------------------------------------------------

-- invoices.customer_id must point at a customer of the invoice's own business.
alter table public.customers
  add constraint customers_id_business_id_key unique (id, business_id);

alter table public.invoices
  drop constraint invoices_customer_id_fkey;

alter table public.invoices
  add constraint invoices_customer_same_business_fkey
  foreign key (customer_id, business_id)
  references public.customers (id, business_id);

-- expenses.linked_expense_id must point at another expense of the same business.
alter table public.expenses
  add constraint expenses_id_business_id_key unique (id, business_id);

alter table public.expenses
  drop constraint expenses_linked_expense_id_fkey;

alter table public.expenses
  add constraint expenses_linked_same_business_fkey
  foreign key (linked_expense_id, business_id)
  references public.expenses (id, business_id)
  on delete set null (linked_expense_id);

-- ---------------------------------------------------------------------------
-- 2. One business per owner for the MVP.
-- ---------------------------------------------------------------------------

alter table public.businesses
  add constraint businesses_owner_id_key unique (owner_id);

-- ---------------------------------------------------------------------------
-- 3. Keep businesses.updated_at current.
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger businesses_set_updated_at
  before update on public.businesses
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Business details printed on invoice PDFs.
-- ---------------------------------------------------------------------------

alter table public.businesses
  add column address text,
  add column email text,
  add column payment_instructions text;

-- ---------------------------------------------------------------------------
-- 5. Onboarding fields required by docs/RULE_NOTES.md:
--    formation state and operating state are separate; Texas franchise-tax
--    taxable-entity status and first-report timing need their own answers.
-- ---------------------------------------------------------------------------

alter table public.businesses
  rename column state to operating_state;

alter table public.businesses
  rename constraint businesses_state_check to businesses_operating_state_check;

alter table public.businesses
  -- State of formation. Nullable only so the column can be added to any
  -- existing rows; the app requires it for every new profile.
  add column formation_state text check (formation_state ~ '^[A-Z]{2}$'),
  -- General partnerships only: owned entirely by natural persons? (RULE_NOTES §1)
  add column gp_owned_by_natural_persons boolean,
  -- Date the business first became subject to Texas franchise tax (RULE_NOTES §3).
  -- First annual report is due May 15 of the following year. Null when unknown
  -- or when the business is not a Texas franchise-tax taxable entity.
  add column tx_franchise_tax_start_date date,
  add column tx_franchise_tax_start_unknown boolean not null default false;
