begin;

drop function if exists public.lookup_auth_email_for_username(text, text);
drop table if exists public.auth_runtime_secrets;

commit;
