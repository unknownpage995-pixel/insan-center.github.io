-- Safe rollback: keep the profile columns, usernames, flags and uniqueness
-- constraint so that no account data is discarded. Revert application code
-- first; remove these schema objects only in a separately reviewed migration.
begin;
drop function if exists public.mark_own_password_changed();
drop function if exists public.change_own_username(text);
drop function if exists public.is_username_available(text);
commit;
