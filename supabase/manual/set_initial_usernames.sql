-- Run only after reviewing both existing Auth UUIDs and the selected usernames.
-- Replace every placeholder before execution; do not invent or reuse names.
-- Usernames must be 3-30 lowercase English letters, digits, dots, underscores
-- or hyphens, and must start with an English letter.
-- This transaction changes Auth emails to <username>@idrak.internal and
-- requires each account to set a new password at its next sign-in.
-- Check that Auth email-change confirmation is disabled before running.
begin;

update public.profiles
set username = 'REPLACE_ME',
    must_change_password = true
where id = 'REPLACE_ME'::uuid
  and role = 'admin';

update auth.users
set email = 'REPLACE_ME@idrak.internal',
    email_change = '',
    email_change_token_new = '',
    email_change_confirm_status = 0,
    updated_at = now()
where id = 'REPLACE_ME'::uuid;

update public.profiles
set username = 'REPLACE_ME',
    must_change_password = true
where id = 'REPLACE_ME'::uuid
  and role = 'reception';

update auth.users
set email = 'REPLACE_ME@idrak.internal',
    email_change = '',
    email_change_token_new = '',
    email_change_confirm_status = 0,
    updated_at = now()
where id = 'REPLACE_ME'::uuid;

-- Verify exactly one active profile per fixed role and that both usernames
-- match their Auth email local-parts before committing.
commit;
