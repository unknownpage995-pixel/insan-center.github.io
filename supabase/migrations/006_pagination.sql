begin;
create index if not exists appointments_start_idx on public.appointments(starts_at,id);
create index if not exists appointments_creator_idx on public.appointments(created_by,id);
create index if not exists payments_created_idx on public.payments(created_at desc,id);
create index if not exists audit_created_idx on public.audit_logs(created_at desc,id);
-- Invoker privileges preserve payment RLS; only explicitly requested appointments.
create function public.appointment_paid(p_ids uuid[]) returns table(appointment_id uuid,paid numeric) language sql stable security invoker set search_path=public as $$
 select p.appointment_id,sum(p.amount) from public.payments p where p.appointment_id=any(p_ids) group by p.appointment_id
$$;
revoke all on function public.appointment_paid(uuid[]) from public,anon;
grant execute on function public.appointment_paid(uuid[]) to authenticated;
commit;
