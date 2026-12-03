begin;

alter table public.profiles
  add column username text,
  add column must_change_password boolean not null default false;

alter table public.profiles
  add constraint profiles_username_format
  check (username is null or username ~ '^[a-z][a-z0-9._-]{2,29}$');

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
    or p_username !~ '^[a-z][a-z0-9._-]{2,29}$' then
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
  if p_username is null or p_username !~ '^[a-z][a-z0-9._-]{2,29}$' then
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

commit;
