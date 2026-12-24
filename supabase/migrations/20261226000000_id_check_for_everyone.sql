-- ========================================================
-- TourMate BD - every student is checked by a person, every year
--
-- Run in the Supabase SQL Editor AFTER 20261225000000_harden_security.sql, then
-- merge the app version it ships with straight away. Safe to run more than once.
--
-- * A university email no longer verifies anyone. It is shown to the reviewer.
-- * Everyone uploads their student ID and a selfie holding it.
-- * Approval lasts one year. Accounts verified before this script have no end
--   date, so they lose access until they are checked too.
-- ========================================================

begin;

alter table public.profiles add column if not exists selfie_url text;
alter table public.profiles add column if not exists verified_until date;

grant select (verified_until) on public.profiles to authenticated;
grant update (selfie_url) on public.profiles to authenticated;

-- The one definition of "verified": approved, and not expired.
create or replace function public.is_verified_profile(p_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = p_id and is_verified and verified_until >= current_date
  );
$$;

create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or public.is_verified_profile(auth.uid());
$$;

create or replace function public.guard_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  under_review boolean;
begin
  -- SQL editor / service role, or an admin reviewing a student.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if (new.id_card_url is not null and split_part(new.id_card_url, '/', 1) <> auth.uid()::text)
     or (new.selfie_url is not null and split_part(new.selfie_url, '/', 1) <> auth.uid()::text) then
    raise exception 'Photos must be uploaded to your own folder.';
  end if;

  if tg_op = 'INSERT' then
    new.is_verified := false;
    new.verified_until := null;
    new.verification_method := 'id_card';
    new.verification_note := null;
    -- A university email settles which university it is, whatever was picked in the form.
    new.university_name := coalesce(
      (select public.university_for_email(u.email) from auth.users u
        where u.id = auth.uid() and u.email_confirmed_at is not null),
      new.university_name);
    return new;
  end if;

  new.is_verified := old.is_verified;
  new.verified_until := old.verified_until;
  new.verification_method := old.verification_method;
  new.verification_note := old.verification_note;

  under_review := old.id_card_url is not null and old.selfie_url is not null;

  if new.id_card_url is distinct from old.id_card_url
     or new.selfie_url is distinct from old.selfie_url then
    -- Otherwise photos could be swapped after the reviewer has looked at them.
    if under_review then
      raise exception 'Your photos are already being checked.';
    end if;
    if public.is_verified_profile(old.id) and old.verified_until > current_date + 30 then
      raise exception 'You are already verified. You can renew in the last 30 days.';
    end if;
    new.verification_note := null;
  end if;

  if under_review or public.is_verified_profile(old.id) then
    -- These are the facts being checked, or already checked, so they are fixed.
    new.full_name := old.full_name;
    new.university_name := old.university_name;
    new.student_id := old.student_id;
    new.gender := old.gender;
  end if;

  return new;
end;
$$;

-- --------------------------------------------------------
-- Admin review
-- --------------------------------------------------------
create or replace function public.admin_review_queue()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(
      to_jsonb(p) || jsonb_build_object(
        'email', u.email,
        'email_university', public.university_for_email(u.email))
      order by p.created_at)
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id_card_url is not null and p.selfie_url is not null
  ), '[]'::jsonb);
end;
$$;

-- Clears the photo paths either way; the app then deletes the photos themselves.
create or replace function public.admin_review_profile(
  p_profile_id uuid, p_approve boolean, p_note text default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;

  if p_approve then
    -- One student ID card cannot verify two accounts.
    if exists (
      select 1
      from public.profiles me
      join public.profiles other
        on other.id <> me.id
        and public.is_verified_profile(other.id)
        and other.university_name = me.university_name
        and lower(trim(other.student_id)) = lower(trim(me.student_id))
      where me.id = p_profile_id
    ) then
      raise exception 'Another verified student already uses this ID number.';
    end if;
    update public.profiles
      set is_verified = true, verified_until = current_date + interval '1 year',
          verification_method = 'id_card', verification_note = null,
          id_card_url = null, selfie_url = null
      where id = p_profile_id and id_card_url is not null and selfie_url is not null;
  else
    -- The account stays, so the student can send better photos.
    update public.profiles
      set id_card_url = null, selfie_url = null,
          verification_note = coalesce(nullif(trim(p_note), ''),
            'We could not verify these photos. Please send clearer ones.')
      where id = p_profile_id and id_card_url is not null and selfie_url is not null;
  end if;

  if not found then
    raise exception 'That student is no longer waiting for review.';
  end if;
end;
$$;

create or replace function public.admin_verified_profiles()
returns setof public.profiles
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return query
    select * from public.profiles
    where is_verified and verified_until >= current_date
    order by full_name;
end;
$$;

create or replace function public.admin_revoke_profile(p_profile_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  update public.profiles
    set is_verified = false, verified_until = null,
        id_card_url = null, selfie_url = null,
        verification_note = 'Your access was removed. Send your photos again to be checked.'
    where id = p_profile_id and is_verified;
  if not found then
    raise exception 'That student is no longer verified.';
  end if;
end;
$$;

-- --------------------------------------------------------
-- These two rules looked at the old flag, which never expired.
-- --------------------------------------------------------
drop policy if exists "Verified users can create tours" on public.tours;
create policy "Verified users can create tours"
  on public.tours for insert to authenticated
  with check (auth.uid() = creator_id and public.is_verified_profile(auth.uid()));

drop policy if exists "Verified users can apply to tours" on public.tour_requests;
create policy "Verified users can apply to tours"
  on public.tour_requests for insert to authenticated
  with check (auth.uid() = applicant_id and public.is_verified_profile(auth.uid()));

-- Admins delete ID photos and selfies once they have decided.
drop policy if exists "Admins delete ID cards" on storage.objects;
create policy "Admins delete ID cards"
  on storage.objects for delete to authenticated
  using (bucket_id = 'id-cards' and public.is_admin());

revoke execute on function public.admin_review_queue() from public, anon;
grant execute on function public.admin_review_queue() to authenticated;

commit;
