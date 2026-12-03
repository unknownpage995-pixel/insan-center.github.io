-- Run only after reviewing both existing Auth UUIDs and the selected usernames.
-- Replace every placeholder before execution; do not invent or reuse names.
-- Usernames must be 3-30 lowercase English letters, digits or dots, and must
-- start with an English letter.
-- Auth users must already have verified, deliverable email addresses.
-- This transaction sets usernames and requires password changes at next login.
-- Do not put email addresses or passwords in this file.
begin;

do $$
begin
  if not exists (
    select 1
      from auth.users u
      join public.profiles p on p.id = u.id
      where u.id = 'REPLACE_ME'::uuid
        and p.role = 'admin'
        and u.email_confirmed_at is not null
        and u.email is not null
        and u.email not ilike '%@idrak.internal'
  ) then
    raise exception 'Admin profile must have a confirmed, deliverable Auth email';
  end if;
  if not exists (
    select 1
      from auth.users u
      join public.profiles p on p.id = u.id
      where u.id = 'REPLACE_ME'::uuid
        and p.role = 'reception'
        and u.email_confirmed_at is not null
        and u.email is not null
        and u.email not ilike '%@idrak.internal'
  ) then
    raise exception 'Reception profile must have a confirmed, deliverable Auth email';
  end if;
end
$$;

update public.profiles
set username = 'REPLACE_ME',
    must_change_password = true
where id = 'REPLACE_ME'::uuid
  and role = 'admin';

update public.profiles
set username = 'REPLACE_ME',
    must_change_password = true
where id = 'REPLACE_ME'::uuid
  and role = 'reception';

-- Verify exactly one active profile per fixed role and that both Auth users
-- retain verified, deliverable email addresses before committing.
commit;
