begin;

alter table public.profiles
  add column username text,
  add column must_change_password boolean not null default false;

alter table public.profiles
  add constraint profiles_username_format
  check (username is null or username ~ '^[a-z][a-z0-9.]{2,29}$');

create unique index profiles_username_lower_uidx
  on public.profiles (lower(username))
  where username is not null;

create function public.is_username_available(p_username text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare normalized text;
begin
  if auth.uid() is null
    or public.staff_role() not in ('admin', 'reception')
    or p_username is null
    or p_username !~ '^[a-z][a-z0-9.]{2,29}$' then
    return false;
  end if;

  normalized := lower(p_username);
  return not exists (
    select 1 from public.profiles where lower(username) = normalized
  );
end
$$;

revoke all on function public.is_username_available(text) from public, anon;
grant execute on function public.is_username_available(text) to authenticated;

create function public.change_own_username(p_username text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare normalized text;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Authentication required';
  end if;
  if public.staff_role() not in ('admin', 'reception') then
    raise exception using errcode = '42501', message = 'Active staff required';
  end if;
  if p_username is null or p_username !~ '^[a-z][a-z0-9.]{2,29}$' then
    raise exception using errcode = '22023', message = 'Invalid username';
  end if;

  normalized := lower(p_username);
  update public.profiles
    set username = normalized
    where id = auth.uid();
  if not found then
    raise exception using errcode = '42501', message = 'Profile not found';
  end if;

  insert into public.audit_logs(actor_id, action, entity, record_id)
    values (auth.uid(), 'username_changed', 'profiles', auth.uid());
end
$$;

revoke all on function public.change_own_username(text) from public, anon;
grant execute on function public.change_own_username(text) to authenticated;

create function public.mark_own_password_changed()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or public.staff_role() not in ('admin', 'reception') then
    raise exception using errcode = '42501', message = 'Active staff required';
  end if;

  update public.profiles
    set must_change_password = false
    where id = auth.uid();

  insert into public.audit_logs(actor_id, action, entity, record_id)
    values (auth.uid(), 'password_changed', 'profiles', auth.uid());
end
$$;

revoke all on function public.mark_own_password_changed() from public, anon;
grant execute on function public.mark_own_password_changed() to authenticated;

create or replace function public.consume_request_limit(
  p_key text,
  p_limit integer
)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  n integer;
  limit_value integer;
  window_duration interval;
  scoped text;
begin
  if p_key like 'login:%' and length(p_key) = 70 then
    scoped := p_key;
    limit_value := 5;
    window_duration := interval '15 minutes';
  elsif p_key like 'iplogin:%' and length(p_key) = 72 then
    scoped := p_key;
    limit_value := 5;
    window_duration := interval '1 minute';
  elsif auth.uid() is not null and p_key = 'api:' || auth.uid()::text then
    scoped := p_key;
    limit_value := 60;
    window_duration := interval '1 minute';
  else
    raise exception using errcode = '42501', message = 'Invalid rate limit scope';
  end if;

  delete from public.request_limits
    where window_start < now() - interval '30 minutes';

  insert into public.request_limits as r
    values (scoped, now(), 1)
  on conflict (key) do update
    set hits = case
      when r.window_start <= now() - window_duration then 1
      else r.hits + 1
    end,
    window_start = case
      when r.window_start <= now() - window_duration then now()
      else r.window_start
    end
  returning hits into n;

  return n <= limit_value;
end
$$;

revoke all on function public.consume_request_limit(text, integer) from public;
grant execute on function public.consume_request_limit(text, integer) to anon, authenticated;

commit;
