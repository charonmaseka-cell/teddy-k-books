-- Teddy K Books — 0003: table privileges.
-- This Supabase project does not auto-grant table privileges, so saves failed
-- with 42501 "permission denied for table businesses".
-- RLS policies (0001) still decide WHICH rows a user can touch; these grants
-- only allow signed-in users to use the tables at all. No access for anon.

grant usage on schema public to authenticated, service_role;

grant select, insert, update, delete on
  public.businesses,
  public.customers,
  public.invoices,
  public.invoice_lines,
  public.payments,
  public.expenses,
  public.obligation_status
to authenticated;

grant all on
  public.businesses,
  public.customers,
  public.invoices,
  public.invoice_lines,
  public.payments,
  public.expenses,
  public.obligation_status
to service_role;
