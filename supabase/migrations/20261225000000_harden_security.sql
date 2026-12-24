-- ========================================================
-- TourMate BD - security hardening
--
-- Run in the Supabase SQL Editor AFTER supabase_schema.sql.
-- Safe to run more than once. Deploy it together with the app version it
-- ships with: the previous front end reads columns this script makes private.
--
-- Also turn ON "Confirm email" in Supabase (Authentication > Sign In / Providers
-- > Email). Without it anyone can type a university address they do not own.
--
-- Accounts created before this script could mark themselves verified. List the ones
-- without a known university email, then remove any you don't recognise in the
-- app under Review IDs > Verified students:
--   select p.full_name, u.email from public.profiles p
--   join auth.users u on u.id = p.id
--   where p.is_verified and public.university_for_email(u.email) is null;
-- ========================================================

begin;

alter table public.profiles add column if not exists verification_note text;

-- --------------------------------------------------------
-- Admins. Keep in step with src/lib/constants/admin.ts, which only decides
-- what the UI shows; this function is what grants access.
-- --------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid()
      and lower(u.email) in ('mohsin.aiub@gmail.com')
      and u.email_confirmed_at is not null
  );
$$;

-- --------------------------------------------------------
-- University emails that verify a student automatically (subdomains included).
-- A general .edu.bd or .ac.bd address is not enough, because schools have them too:
-- everyone else is checked by student ID. Keep in step with
-- src/lib/constants/universities.ts, which only decides what the UI says.
-- --------------------------------------------------------
create table if not exists public.university_domains (
  domain text primary key,
  university_name text not null
);
alter table public.university_domains enable row level security;
revoke all on public.university_domains from anon, authenticated;
insert into public.university_domains (domain, university_name) values
  ('du.ac.bd', 'University of Dhaka (DU)'),
  ('buet.ac.bd', 'Bangladesh University of Engineering and Technology (BUET)'),
  ('ug.buet.ac.bd', 'Bangladesh University of Engineering and Technology (BUET)'),
  ('g.bracu.ac.bd', 'BRAC University'),
  ('bracu.ac.bd', 'BRAC University'),
  ('northsouth.edu', 'North South University (NSU)'),
  ('aiub.edu', 'American International University-Bangladesh (AIUB)'),
  ('iut-dhaka.edu', 'Islamic University of Technology (IUT)'),
  ('sust.edu', 'Shahjalal University of Science and Technology (SUST)'),
  ('juniv.edu', 'Jahangirnagar University (JU)'),
  ('ru.ac.bd', 'University of Rajshahi (RU)'),
  ('cu.ac.bd', 'University of Chittagong (CU)'),
  ('kuet.ac.bd', 'Khulna University of Engineering & Technology (KUET)'),
  ('cuet.ac.bd', 'Chittagong University of Engineering & Technology (CUET)'),
  ('ruet.ac.bd', 'Rajshahi University of Engineering & Technology (RUET)'),
  ('uiu.ac.bd', 'United International University (UIU)'),
  ('ewubd.edu', 'East West University (EWU)'),
  ('iub.edu.bd', 'Independent University, Bangladesh (IUB)'),
  ('diu.edu.bd', 'Daffodil International University (DIU)'),
  ('aust.edu', 'Ahsanullah University of Science and Technology (AUST)')
on conflict (domain) do update set university_name = excluded.university_name;

create or replace function public.university_for_email(p_email text)
returns text
language sql stable security definer set search_path = ''
as $$
  select d.university_name
  from public.university_domains d
  where split_part(lower(p_email), '@', 2) = d.domain
     or right(split_part(lower(p_email), '@', 2), length(d.domain) + 1) = '.' || d.domain
  order by length(d.domain) desc
  limit 1;
$$;

-- Who may see trips and other students.
create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.is_admin() or exists (
    select 1 from public.profiles where id = auth.uid() and is_verified
  );
$$;

-- --------------------------------------------------------
-- Profiles: verification is decided here, never by the browser.
-- --------------------------------------------------------
create or replace function public.guard_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  email_university text;
begin
  -- SQL editor / service role, or an admin reviewing a student.
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.id_card_url is not null
     and split_part(new.id_card_url, '/', 1) <> auth.uid()::text then
    raise exception 'Student ID photos must be uploaded to your own folder.';
  end if;

  if tg_op = 'INSERT' then
    select public.university_for_email(u.email)
      into email_university
      from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null;

    new.is_verified := email_university is not null;
    -- The email proves which university it is, whatever was picked in the form.
    new.university_name := coalesce(email_university, new.university_name);
    new.verification_method :=
      case when new.is_verified then 'edu_email' else 'id_card' end;
    new.verification_note := null;
    return new;
  end if;

  new.is_verified := old.is_verified;
  new.verification_method := old.verification_method;
  new.verification_note := old.verification_note;

  if old.is_verified then
    -- These are the facts that were verified, so they are now fixed.
    new.full_name := old.full_name;
    new.university_name := old.university_name;
    new.student_id := old.student_id;
    new.gender := old.gender;
  elsif new.id_card_url is distinct from old.id_card_url then
    new.verification_note := null; -- a new photo restarts the review
  end if;

  return new;
end;
$$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before insert or update on public.profiles
  for each row execute function public.guard_profile();

drop policy if exists "Anyone can view profiles" on public.profiles;
drop policy if exists "Verified students can view profiles" on public.profiles;
create policy "Verified students can view profiles"
  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_member());

-- Even members cannot read each other's phone number, student ID, ID photo or gender.
revoke all on public.profiles from anon, authenticated;
grant select (id, full_name, university_name, department, is_verified, avatar_url, created_at)
  on public.profiles to authenticated;
grant insert (id, full_name, university_name, department, student_id, id_card_url, gender, phone_number, avatar_url)
  on public.profiles to authenticated;
grant update (full_name, university_name, department, student_id, id_card_url, gender, phone_number, avatar_url)
  on public.profiles to authenticated;

-- A student's own complete profile.
create or replace function public.my_profile()
returns setof public.profiles
language sql stable security definer set search_path = ''
as $$
  select * from public.profiles where id = auth.uid();
$$;

create or replace function public.admin_pending_profiles()
returns setof public.profiles
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  return query
    select * from public.profiles
    where not is_verified and id_card_url is not null
    order by created_at;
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
    -- One student ID card cannot verify two accounts.
    if exists (
      select 1
      from public.profiles me
      join public.profiles other
        on other.id <> me.id
        and other.is_verified and other.verification_method = 'id_card'
        and other.university_name = me.university_name
        and lower(trim(other.student_id)) = lower(trim(me.student_id))
      where me.id = p_profile_id
    ) then
      raise exception 'Another verified student already uses this ID number.';
    end if;
    update public.profiles
      set is_verified = true, verification_method = 'id_card', verification_note = null
      where id = p_profile_id;
  else
    -- The account stays, so the student can upload a better photo.
    update public.profiles
      set id_card_url = null,
          verification_note = coalesce(nullif(trim(p_note), ''),
            'We could not verify this photo. Please upload a clearer one.')
      where id = p_profile_id and not is_verified;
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
  return query select * from public.profiles where is_verified order by full_name;
end;
$$;

-- For anyone who turns out not to be a student. They and their trips disappear for
-- everyone else, and only a new ID review can let them back in.
create or replace function public.admin_revoke_profile(p_profile_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required.' using errcode = '42501';
  end if;
  update public.profiles
    set is_verified = false, id_card_url = null,
        verification_note = 'Your access was removed. Upload your student ID to be checked again.'
    where id = p_profile_id and is_verified;
  if not found then
    raise exception 'That student is no longer verified.';
  end if;
end;
$$;

create or replace function public.is_verified_profile(p_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = p_id and is_verified);
$$;

-- --------------------------------------------------------
-- Tours: only for verified students, and the WhatsApp link is private.
-- --------------------------------------------------------
revoke all on public.tours from anon, authenticated;
grant select (id, creator_id, title, destination, departure_date, return_date, estimated_budget_bdt,
              max_members, gender_preference, description, status, created_at)
  on public.tours to authenticated;
grant insert (creator_id, title, destination, departure_date, return_date, estimated_budget_bdt,
              max_members, gender_preference, description, whatsapp_group_link)
  on public.tours to authenticated;
grant update (title, destination, departure_date, return_date, estimated_budget_bdt,
              max_members, gender_preference, description, whatsapp_group_link, status)
  on public.tours to authenticated;

drop policy if exists "Anyone can view open tours" on public.tours;
drop policy if exists "Verified students can view tours" on public.tours;
create policy "Verified students can view tours"
  on public.tours for select to authenticated
  using (
    creator_id = auth.uid()
    or public.is_admin()
    or (public.is_member() and public.is_verified_profile(creator_id))
  );

drop policy if exists "Tour creator can update tour" on public.tours;
create policy "Tour creator can update tour"
  on public.tours for update to authenticated
  using (auth.uid() = creator_id and public.is_member());

drop policy if exists "Verified users can create tours" on public.tours;
create policy "Verified users can create tours"
  on public.tours for insert to authenticated
  with check (
    auth.uid() = creator_id
    and exists (
      select 1 from public.profiles
      where profiles.id = auth.uid() and profiles.is_verified
    )
  );

-- "not valid": applies to new and edited rows without failing on old ones.
alter table public.tours drop constraint if exists tours_dates_in_order;
alter table public.tours add constraint tours_dates_in_order
  check (return_date >= departure_date) not valid;
alter table public.tours drop constraint if exists tours_sensible_numbers;
alter table public.tours add constraint tours_sensible_numbers
  check (estimated_budget_bdt between 1 and 1000000 and max_members between 1 and 100) not valid;
alter table public.tours drop constraint if exists tours_whatsapp_link;
alter table public.tours add constraint tours_whatsapp_link
  check (whatsapp_group_link is null or whatsapp_group_link ~ '^https://chat\.whatsapp\.com/') not valid;

create or replace function public.get_tour_group_link(p_tour_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select t.whatsapp_group_link
  from public.tours t
  where t.id = p_tour_id
    and public.is_member()
    and (
      t.creator_id = auth.uid()
      or exists (
        select 1 from public.tour_requests r
        where r.tour_id = t.id and r.applicant_id = auth.uid() and r.status = 'accepted'
      )
    );
$$;

-- --------------------------------------------------------
-- Join requests: applicants cannot accept themselves, and limits are enforced.
-- --------------------------------------------------------
revoke all on public.tour_requests from anon, authenticated;
grant select on public.tour_requests to authenticated;
grant insert (tour_id, applicant_id, message) on public.tour_requests to authenticated;
grant update (status) on public.tour_requests to authenticated;

drop policy if exists "Tour creator can update request status" on public.tour_requests;
create policy "Tour creator can update request status"
  on public.tour_requests for update to authenticated
  using (
    public.is_member()
    and exists (
      select 1 from public.tours
      where tours.id = tour_requests.tour_id and tours.creator_id = auth.uid()
    )
  );

create or replace function public.guard_tour_request()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  trip public.tours%rowtype;
  applicant_gender text;
  accepted_count integer;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;

  -- Lock the trip so two accepts cannot both take the last spot.
  select * into trip from public.tours where id = new.tour_id for update;

  if tg_op = 'INSERT' then
    new.status := 'pending';
    if trip.creator_id = new.applicant_id then
      raise exception 'You are hosting this trip.';
    end if;
    if trip.status <> 'open' or trip.departure_date < current_date then
      raise exception 'This trip is no longer taking requests.';
    end if;
    select gender into applicant_gender from public.profiles where id = new.applicant_id;
    if (trip.gender_preference = 'female_only' and applicant_gender is distinct from 'female')
       or (trip.gender_preference = 'male_only' and applicant_gender is distinct from 'male') then
      raise exception 'This trip is limited to % students.',
        case trip.gender_preference when 'female_only' then 'female' else 'male' end;
    end if;
    return new;
  end if;

  if new.status = 'accepted' then
    select count(*) into accepted_count from public.tour_requests
      where tour_id = new.tour_id and status = 'accepted' and id <> new.id;
    if accepted_count >= trip.max_members then
      raise exception 'This trip is full. All % spots are taken.', trip.max_members;
    end if;
    if accepted_count + 1 = trip.max_members and trip.status = 'open' then
      update public.tours set status = 'full' where id = trip.id;
    end if;
  elsif old.status = 'accepted' and trip.status = 'full' then
    update public.tours set status = 'open' where id = trip.id;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_tour_request on public.tour_requests;
create trigger guard_tour_request before insert or update on public.tour_requests
  for each row execute function public.guard_tour_request();

-- --------------------------------------------------------
-- Student ID photos: a private bucket, 5 MB images only.
-- --------------------------------------------------------
insert into storage.buckets (id, name, public) values ('id-cards', 'id-cards', false)
  on conflict (id) do nothing;
update storage.buckets
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
  where id = 'id-cards';

drop policy if exists "Students upload their own ID card" on storage.objects;
create policy "Students upload their own ID card"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'id-cards' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Students and admins view ID cards" on storage.objects;
create policy "Students and admins view ID cards"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'id-cards'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- --------------------------------------------------------
-- Function access
-- --------------------------------------------------------
revoke execute on function public.university_for_email(text) from public, anon, authenticated;
revoke execute on function
  public.is_member(), public.is_verified_profile(uuid),
  public.admin_verified_profiles(), public.admin_revoke_profile(uuid),
  public.is_admin(), public.my_profile(), public.admin_pending_profiles(),
  public.admin_review_profile(uuid, boolean, text), public.get_tour_group_link(uuid)
  from public, anon;
grant execute on function
  public.is_member(), public.is_verified_profile(uuid),
  public.admin_verified_profiles(), public.admin_revoke_profile(uuid),
  public.is_admin(), public.my_profile(), public.admin_pending_profiles(),
  public.admin_review_profile(uuid, boolean, text), public.get_tour_group_link(uuid)
  to authenticated;

commit;
