-- PR 1: stable, five-character SQLSTATE values; no role/policy changes.
-- Apply after 001_core.sql and 002_center_identity.sql.
begin;

create or replace function public.validate_appointment() returns trigger language plpgsql security definer set search_path=public as $$
declare local_start timestamp; local_end timestamp; tz text;
begin
 new.ends_at := new.starts_at + make_interval(mins=>new.duration);
 if tg_op='UPDATE' and exists(select 1 from payments where appointment_id=new.id) and (new.patient_id<>old.patient_id or new.fee < (select coalesce(sum(amount),0) from payments where appointment_id=new.id) or new.status in ('cancelled','rescheduled')) then raise exception using errcode = 'I0004', message = 'Paid appointments cannot be cancelled, transferred or reduced below paid amount'; end if;
 if new.status in ('cancelled','rescheduled') then return new; end if;
 if not exists(select 1 from patients where id=new.patient_id and active) or not exists(select 1 from specialists where id=new.specialist_id and active) or not exists(select 1 from services where id=new.service_id and active) then raise exception using errcode = 'I0005', message = 'Inactive patient, specialist or service'; end if;
 select timezone into tz from center_settings limit 1;
 local_start:=new.starts_at at time zone coalesce(tz,'Asia/Gaza'); local_end:=new.ends_at at time zone coalesce(tz,'Asia/Gaza');
 if local_start::date<>local_end::date or not exists(select 1 from working_hours where specialist_id=new.specialist_id and day_of_week=extract(dow from local_start) and start_time<=local_start::time and end_time>=local_end::time) then raise exception using errcode = 'I0001', message = 'Outside specialist working hours'; end if;
 if tg_op='UPDATE' and new.fee < (select coalesce(sum(amount),0) from payments where appointment_id=new.id) then raise exception using errcode = 'I0010', message = 'Fee cannot be less than paid amount'; end if;
 return new;
end $$;

create or replace function public.validate_payment() returns trigger language plpgsql security definer set search_path=public as $$
declare ap public.appointments; paid numeric;
begin
 select * into ap from appointments where id=new.appointment_id for update;
 if ap.id is null or ap.patient_id<>new.patient_id or ap.status in ('cancelled','rescheduled') then raise exception using errcode = 'I0002', message = 'Invalid appointment'; end if;
 select coalesce(sum(amount),0) into paid from payments where appointment_id=new.appointment_id;
 if paid+new.amount>ap.fee then raise exception using errcode = 'I0003', message = 'Payment exceeds remaining balance'; end if;
 new.received_by:=auth.uid(); return new;
end $$;

create or replace function public.restrict_specialist_update() returns trigger language plpgsql set search_path=public as $$ begin
 if public.staff_role()='specialist' and (to_jsonb(new)-'attendance'-'status') is distinct from (to_jsonb(old)-'attendance'-'status') then raise exception using errcode = 'I0006', message = 'Specialists may only change attendance and status'; end if;
 if public.staff_role()='specialist' and new.status not in (old.status,'completed') then raise exception using errcode = 'I0007', message = 'Status not permitted'; end if;
 return new; end $$;

create or replace function public.notification_read_only() returns trigger language plpgsql as $$ begin
 if new.recipient_id<>old.recipient_id or new.message<>old.message or new.created_at<>old.created_at then raise exception using errcode = 'I0008', message = 'Notification content is immutable'; end if;return new;end $$;

create or replace function public.protect_currency() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if new.currency<>old.currency and exists(select 1 from appointments) then raise exception using errcode = 'I0009', message = 'Currency cannot change after appointments are recorded'; end if;return new;end $$;

commit;
