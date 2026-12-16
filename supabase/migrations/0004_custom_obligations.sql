-- Teddy K Books — 0004: owner-entered deadlines for states without a rules pack.
-- BRIEF 4.2: every other state is owner-entered dates, shown exactly as entered.
-- Grants are included (see CLAUDE.md): authenticated + service_role, never anon.

create table public.custom_obligations (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  title text not null,
  state text check (state is null or state ~ '^[A-Z]{2}$'),
  due_date date not null,
  source_url text,
  note text,
  created_at timestamptz not null default now()
);

create index custom_obligations_business_id_idx on public.custom_obligations (business_id);

alter table public.custom_obligations enable row level security;

create policy "custom_obligations_all_own" on public.custom_obligations
  for all to authenticated
  using (exists (
    select 1 from public.businesses b
    where b.id = custom_obligations.business_id and b.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.businesses b
    where b.id = custom_obligations.business_id and b.owner_id = (select auth.uid())
  ));

grant select, insert, update, delete on public.custom_obligations to authenticated;
grant all on public.custom_obligations to service_role;
