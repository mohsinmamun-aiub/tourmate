-- ========================================================
-- TourMate BD - a confirmed student email needs no photos
--
-- Run in the Supabase SQL Editor AFTER 20261226000000_id_check_for_everyone.sql.
-- Safe to run more than once.
--
-- * A confirmed student email at a university in public.university_domains
--   verifies the student for one year. Everyone else, including teachers and
--   staff at those universities, still has to send a student ID and a selfie.
-- * Existing accounts with such an email are verified too, unless a reviewer has
--   rejected or removed them, or their photos are waiting for review.
-- ========================================================

begin;

-- Teachers and staff share their university's domain, so the domain is not enough.
-- An address counts as a student's if it is on a students-only subdomain, or has a
-- student ID or batch number in it. Anything unclear goes to the photo check.
-- Keep in step with isStudentEmail() in src/lib/constants/universities.ts.
create or replace function public.is_student_email(p_email text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.university_for_email(p_email) is not null and (
    split_part(lower(p_email), '@', 2) ~ '^(student|students|stud|std|stu|ug|ugrad)\.'
    or split_part(lower(p_email), '@', 2) = 'g.bracu.ac.bd'
    -- Anyone can add "+123" to their own address, so ignore that part.
    or split_part(split_part(lower(p_email), '@', 1), '+', 1) ~ '[0-9]{3}'
  );
$$;
revoke execute on function public.is_student_email(text) from public, anon, authenticated;

create or replace function public.guard_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  under_review boolean;
  email_university text;
  student_email boolean;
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
    select public.university_for_email(u.email), public.is_student_email(u.email)
      into email_university, student_email
      from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;

    new.is_verified := coalesce(student_email, false);
    new.verified_until :=
      case when new.is_verified then current_date + interval '1 year' end;
    new.verification_method :=
      case when new.is_verified then 'edu_email' else 'id_card' end;
    new.verification_note := null;
    -- The email settles which university it is, whatever was picked in the form.
    new.university_name := coalesce(email_university, new.university_name);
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
    -- One student ID card cannot verify two accounts. Numbers typed by students who
    -- were verified by email are ignored: nobody has checked those.
    if exists (
      select 1
      from public.profiles me
      join public.profiles other
        on other.id <> me.id
        and public.is_verified_profile(other.id)
        and other.verification_method = 'id_card'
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

update public.profiles p
  set is_verified = true, verified_until = current_date + interval '1 year',
      verification_method = 'edu_email',
      university_name = public.university_for_email(u.email)
  from auth.users u
  where u.id = p.id
    and u.email_confirmed_at is not null
    and public.is_student_email(u.email)
    and p.verified_until is null
    and p.verification_note is null
    and (p.id_card_url is null or p.selfie_url is null);

-- Anyone let in by an email that does not look like a student's must send photos.
update public.profiles p
  set is_verified = false, verified_until = null, verification_method = 'id_card'
  from auth.users u
  where u.id = p.id
    and p.is_verified
    and p.verification_method = 'edu_email'
    and not public.is_student_email(u.email);

commit;
