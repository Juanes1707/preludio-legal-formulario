begin;

create table if not exists public.preludio_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('abogado', 'administrador')),
  active boolean not null default false
);

alter table public.preludio_staff enable row level security;
revoke all on table public.preludio_staff from anon, authenticated, public;
grant select on table public.preludio_staff to authenticated;

drop policy if exists preludio_staff_read_own on public.preludio_staff;
create policy preludio_staff_read_own on public.preludio_staff
  for select to authenticated
  using (user_id = (select auth.uid()));

commit;
