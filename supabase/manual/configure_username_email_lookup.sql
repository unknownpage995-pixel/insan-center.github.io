-- Run only after applying 010_recovery_email_auth.sql.
-- Generate a unique random secret of at least 32 bytes. Set the exact same
-- value in the server-only AUTH_EMAIL_LOOKUP_SECRET environment variable.
-- Never commit the real value or send it through chat or email.
begin;

do $$
begin
  if 'REPLACE_WITH_A_RANDOM_SECRET_OF_AT_LEAST_32_BYTES' like 'REPLACE_%' then
    raise exception 'Replace the placeholder with a random secret before running';
  end if;
end
$$;

insert into public.auth_runtime_secrets(name, value)
values (
  'username_email_lookup',
  'REPLACE_WITH_A_RANDOM_SECRET_OF_AT_LEAST_32_BYTES'
)
on conflict (name) do update set value = excluded.value;

commit;
