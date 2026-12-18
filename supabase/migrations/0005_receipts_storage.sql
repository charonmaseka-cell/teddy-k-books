-- Teddy K Books — 0005: private receipt images in Supabase Storage.
--
-- Receipts are stored in a PRIVATE bucket named "receipts". Each object's
-- path starts with the business id:
--
--     receipts/<business_id>/<uuid>.<ext>
--
-- Storage row-level security limits every operation on that bucket to the
-- owner of the business named in the first path segment. The app never
-- exposes a public URL: /expenses/:id/receipt checks the session and business
-- ownership, then redirects to a short-lived signed URL.
--
-- Storage grants: Supabase manages the privileges on storage.objects itself
-- (and the postgres role cannot alter them), so this migration adds no grant
-- statements. The owner-only policies below are what restrict access.
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- 1. The expense row remembers where its receipt image is stored.
-- ---------------------------------------------------------------------------
alter table public.expenses add column if not exists receipt_path text;

-- ---------------------------------------------------------------------------
-- 2. The private bucket. public = false means no unauthenticated URL works.
--    (Storage has RLS enabled on storage.objects by default in Supabase.)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do update set public = false;

-- ---------------------------------------------------------------------------
-- 3. Owner-only policies on storage.objects for this bucket.
--    (storage.foldername(name))[1] is the first folder of the object path,
--    which we set to the business id.
-- ---------------------------------------------------------------------------
drop policy if exists "receipts_select_own" on storage.objects;
create policy "receipts_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = (select auth.uid())
    )
  );

drop policy if exists "receipts_insert_own" on storage.objects;
create policy "receipts_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = (select auth.uid())
    )
  );

drop policy if exists "receipts_update_own" on storage.objects;
create policy "receipts_update_own" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'receipts'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'receipts'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = (select auth.uid())
    )
  );

drop policy if exists "receipts_delete_own" on storage.objects;
create policy "receipts_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'receipts'
    and exists (
      select 1 from public.businesses b
      where b.id::text = (storage.foldername(name))[1]
        and b.owner_id = (select auth.uid())
    )
  );

-- Note: the new expenses.receipt_path column is covered by the existing
-- table-level grants on public.expenses from 0003_grants.sql.
