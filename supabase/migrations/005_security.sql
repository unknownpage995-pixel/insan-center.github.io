begin;
create table public.admin_guard(singleton boolean primary key default true check(singleton),version bigint not null default 0);
insert into public.admin_guard default values;
revoke all on public.admin_guard from public,anon,authenticated;
create function public.protect_last_admin() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if old.role='admin' and old.active and (tg_op='DELETE' or new.role<>'admin' or not new.active) then
  update public.admin_guard set version=version+1 where singleton;
  if not exists(select 1 from public.profiles where id<>old.id and role='admin' and active) then raise exception using errcode='I0011',message='Last active administrator'; end if;
 end if;
 if tg_op='DELETE' then return old; end if;return new;
end $$;
create trigger protect_last_admin before update or delete on public.profiles for each row execute function public.protect_last_admin();
alter table public.payments add column idempotency_key uuid;
create unique index payment_idempotency on public.payments(received_by,idempotency_key) where idempotency_key is not null;
create function public.payment_timestamp() returns trigger language plpgsql as $$ begin
 if new.created_at is distinct from now() then raise exception using errcode='I0012',message='Payment timestamp is server owned'; end if;
 new.created_at:=now();return new;
end $$;
create trigger a_payment_timestamp before insert on public.payments for each row execute function public.payment_timestamp();
create function public.record_payment(p_patient uuid,p_appointment uuid,p_amount numeric,p_method text,p_key uuid) returns uuid language plpgsql security invoker set search_path=public as $$
declare prior public.payments; result uuid;
begin
 if auth.uid() is null or p_key is null then raise exception using errcode='42501',message='Authenticated key required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||p_key::text,0));
 select * into prior from public.payments where received_by=auth.uid() and idempotency_key=p_key;
 if prior.id is not null then
  if prior.patient_id<>p_patient or prior.appointment_id<>p_appointment or prior.amount<>p_amount or prior.method<>p_method then raise exception using errcode='I0013',message='Idempotency payload conflict';end if;
  return prior.id;
 end if;
 insert into public.payments(patient_id,appointment_id,amount,method,idempotency_key) values(p_patient,p_appointment,p_amount,p_method,p_key) returning id into result;
 return result;
end $$;
revoke all on function public.record_payment(uuid,uuid,numeric,text,uuid) from public,anon;
grant execute on function public.record_payment(uuid,uuid,numeric,text,uuid) to authenticated;
-- Shared fixed-window counters: no per-process production bypass.
create table public.request_limits(key text primary key,window_start timestamptz not null,hits integer not null);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from public,anon,authenticated;
create function public.consume_request_limit(p_key text,p_limit integer) returns boolean language plpgsql security definer set search_path=public as $$
declare n integer; limit_value integer; scoped text;
begin
 if p_key like 'login:%' and length(p_key)=70 then scoped:=p_key;limit_value:=5;
 elsif auth.uid() is not null and p_key='api:'||auth.uid()::text then scoped:=p_key;limit_value:=60;
 else raise exception using errcode='42501',message='Invalid rate limit scope'; end if;
 delete from public.request_limits where window_start < now()-interval '2 minutes';
 insert into public.request_limits as r values(scoped,date_trunc('minute',now()),1)
 on conflict(key) do update set hits=case when r.window_start=excluded.window_start then r.hits+1 else 1 end,window_start=excluded.window_start returning hits into n;
 return n<=limit_value;
end $$;
revoke all on function public.consume_request_limit(text,integer) from public;
grant execute on function public.consume_request_limit(text,integer) to anon,authenticated;
commit;
