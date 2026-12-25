-- ========================================================
-- TourMate BD - the main admin can add and remove other admins
--
-- Run in the Supabase SQL Editor AFTER
-- 20261227000000_university_email_skips_photos.sql. Safe to run more than once.
--
-- * The main admin is set in is_owner() below and cannot be removed from the site.
-- * Other admins can review students, but cannot add or remove admins.
-- * An added email only counts once its account has confirmed that email.
-- ========================================================

begin;

create table if not exists public.admins (
  email text primary key check (email = lower(trim(email))),
  added_at timestamptz not null default now()
);
-- No policies and no grants: only the functions below can touch this table.
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_owner()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and lower(u.email) = 'mohsin.aiub@gmail.com'
      and u.email_confirmed_at is not null
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_owner() or exists (
    select 1
    from auth.users u
    join public.admins a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
  );
$$;

-- What the site should show: 'owner', 'admin' or null.
create or replace function public.my_role()
returns text
language sql stable security definer set search_path = ''
as $$
  select case when public.is_owner() then 'owner' when public.is_admin() then 'admin' end;
$$;

create or replace function public.owner_list_admins()
returns table (email text, added_at timestamptz, has_account boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the main admin can do this.' using errcode = '42501';
  end if;
  return query
    select a.email, a.added_at, exists (
      select 1 from auth.users u
      where lower(u.email) = a.email and u.email_confirmed_at is not null)
    from public.admins a
    order by a.added_at;
end;
$$;

create or replace function public.owner_add_admin(p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  new_email text := lower(trim(p_email));
begin
  if not public.is_owner() then
    raise exception 'Only the main admin can do this.' using errcode = '42501';
  end if;
  if new_email is null or new_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a full email address.';
  end if;
  if exists (select 1 from auth.users u where u.id = auth.uid() and lower(u.email) = new_email) then
    raise exception 'You are already the main admin.';
  end if;
  insert into public.admins (email) values (new_email) on conflict do nothing;
  if not found then
    raise exception 'That email is already an admin.';
  end if;
end;
$$;

create or replace function public.owner_remove_admin(p_email text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_owner() then
    raise exception 'Only the main admin can do this.' using errcode = '42501';
  end if;
  delete from public.admins a where a.email = lower(trim(p_email));
  if not found then
    raise exception 'That email is no longer an admin.';
  end if;
end;
$$;

revoke execute on function
  public.is_owner(), public.my_role(), public.owner_list_admins(),
  public.owner_add_admin(text), public.owner_remove_admin(text)
  from public, anon;
grant execute on function
  public.is_owner(), public.my_role(), public.owner_list_admins(),
  public.owner_add_admin(text), public.owner_remove_admin(text)
  to authenticated;

commit;
