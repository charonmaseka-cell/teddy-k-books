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
