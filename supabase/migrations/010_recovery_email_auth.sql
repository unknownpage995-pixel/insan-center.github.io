begin;

create table public.auth_runtime_secrets (
  name text primary key check (name = 'username_email_lookup'),
  value text not null check (length(value) >= 32)
);

alter table public.auth_runtime_secrets enable row level security;
revoke all on public.auth_runtime_secrets from public, anon, authenticated;

create function public.lookup_auth_email_for_username(
  p_username text,
  p_secret text
)
returns text
language plpgsql
stable
security definer
set search_path = pg_catalog, public, auth, pg_temp
as $$
declare
  result_email text;
begin
  if p_secret is null or not exists (
    select 1
      from public.auth_runtime_secrets
      where name = 'username_email_lookup'
        and value = p_secret
  ) then
    raise exception using errcode = '42501', message = 'Not authorized';
  end if;

  if p_username is null or p_username !~ '^[a-z][a-z0-9.]{2,29}$' then
    return null;
  end if;

  select u.email
    into result_email
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.username = lower(p_username)
      and p.active
      and p.role in ('admin', 'reception')
    limit 1;

  return result_email;
end
$$;

revoke all on function public.lookup_auth_email_for_username(text, text)
  from public;
grant execute on function public.lookup_auth_email_for_username(text, text)
  to anon, authenticated;

commit;
