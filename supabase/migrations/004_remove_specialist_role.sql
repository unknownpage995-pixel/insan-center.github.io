begin;
-- Preserve former specialist accounts and all clinical records for retention.
update public.profiles set role='reception' where role='specialist';
alter table public.profiles alter column role set default 'reception';
alter table public.profiles add constraint staff_roles_current check(role::text in ('admin','reception'));
alter table public.appointments add column created_by uuid references public.profiles default auth.uid();
-- Historical ownership is unknown: NULL stays admin-only for payments.
create function public.stamp_appointment_creator() returns trigger language plpgsql as $$ begin
 if tg_op='INSERT' then new.created_by:=auth.uid(); else new.created_by:=old.created_by; end if; return new;
end $$;
create trigger appointment_creator before insert or update on public.appointments for each row execute function public.stamp_appointment_creator();
drop policy clinical_read on public.clinical_notes;
drop policy clinical_insert on public.clinical_notes;
create function public.clinical_locked() returns trigger language plpgsql as $$ begin raise exception using errcode='42501',message='Clinical records are read-only and unavailable'; end $$;
create trigger clinical_locked before insert or update or delete on public.clinical_notes for each row execute function public.clinical_locked();
drop policy appointments_read on public.appointments;
drop policy appointments_update on public.appointments;
create policy appointments_read on public.appointments for select to authenticated using(public.staff_role() in ('admin','reception'));
create policy appointments_update on public.appointments for update to authenticated using(public.staff_role() in ('admin','reception')) with check(public.staff_role() in ('admin','reception'));
create or replace function public.can_view_patient(pid uuid) returns boolean language sql stable security definer set search_path=public as $$ select public.staff_role() in ('admin','reception') $$;
create or replace function public.owns_specialist(sid uuid) returns boolean language sql stable security definer set search_path=public as $$ select false $$;
drop trigger if exists a_restrict_update on public.appointments;
drop policy payments_read on public.payments;
drop policy payments_insert on public.payments;
create policy payments_read on public.payments for select to authenticated using(public.staff_role()='admin' or (public.staff_role()='reception' and exists(select 1 from public.appointments a where a.id=appointment_id and a.created_by=auth.uid())));
create policy payments_insert on public.payments for insert to authenticated with check(public.staff_role()='admin' or (public.staff_role()='reception' and exists(select 1 from public.appointments a where a.id=appointment_id and a.created_by=auth.uid())));
-- Reception manages scheduling catalogs, but never settings/users/audit.
drop policy specialists_write on public.specialists;
drop policy services_write on public.services;
drop policy hours_write on public.working_hours;
create policy specialists_write on public.specialists for all to authenticated using(public.staff_role() in ('admin','reception')) with check(public.staff_role() in ('admin','reception'));
create policy services_write on public.services for all to authenticated using(public.staff_role() in ('admin','reception')) with check(public.staff_role() in ('admin','reception'));
create policy hours_write on public.working_hours for all to authenticated using(public.staff_role() in ('admin','reception')) with check(public.staff_role() in ('admin','reception'));
commit;
