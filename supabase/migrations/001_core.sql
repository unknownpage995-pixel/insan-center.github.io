-- Apply in a new Supabase PostgreSQL project. All sensitive access is authenticated.
begin;
create extension if not exists btree_gist;
create type public.staff_role as enum ('admin','reception','specialist');
create table public.profiles(id uuid primary key references auth.users on delete cascade, full_name text not null, role public.staff_role not null default 'specialist', active boolean not null default true, created_at timestamptz not null default now());
create function public.staff_role() returns text language sql stable security definer set search_path=public as $$ select role::text from profiles where id=auth.uid() and active $$;
create table public.patients(id uuid primary key default gen_random_uuid(), full_name text not null check(length(full_name) between 2 and 160), date_of_birth date check(date_of_birth <= current_date), guardian_name text not null, phone text not null, alternative_phone text, administrative_notes text, active boolean not null default true, created_at timestamptz not null default now());
create table public.specialists(id uuid primary key default gen_random_uuid(), profile_id uuid unique references public.profiles(id), full_name text not null, specialty text not null, phone text, email text, preferred_duration integer not null default 45 check(preferred_duration between 5 and 240), active boolean not null default true, created_at timestamptz not null default now());
create table public.services(id uuid primary key default gen_random_uuid(), name text not null unique, description text, duration integer not null default 45 check(duration between 5 and 240), price numeric(12,2) check(price >= 0 and price <> 'NaN'::numeric), active boolean not null default true, created_at timestamptz not null default now());
create table public.working_hours(id uuid primary key default gen_random_uuid(), specialist_id uuid not null references public.specialists, day_of_week integer not null check(day_of_week between 0 and 6), start_time time not null, end_time time not null, check(end_time > start_time), unique(specialist_id,day_of_week,start_time));
create table public.appointments(id uuid primary key default gen_random_uuid(), patient_id uuid not null references public.patients, specialist_id uuid not null references public.specialists, service_id uuid not null references public.services, starts_at timestamptz not null, duration integer not null default 45 check(duration between 5 and 240), ends_at timestamptz not null, fee numeric(12,2) not null check(fee>=0 and fee <> 'NaN'::numeric), status text not null default 'scheduled' check(status in ('scheduled','confirmed','completed','cancelled','rescheduled')), attendance text not null default 'pending' check(attendance in ('pending','present','absent','excused')), notes text, created_at timestamptz not null default now(), constraint specialist_no_overlap exclude using gist(specialist_id with =, tstzrange(starts_at,ends_at,'[)') with &&) where(status not in ('cancelled','rescheduled')), constraint patient_no_overlap exclude using gist(patient_id with =, tstzrange(starts_at,ends_at,'[)') with &&) where(status not in ('cancelled','rescheduled')));
create table public.payments(id uuid primary key default gen_random_uuid(), patient_id uuid not null references public.patients, appointment_id uuid not null references public.appointments, amount numeric(12,2) not null check(amount>0 and amount <> 'NaN'::numeric), method text not null check(method in ('cash','bank','card','other')), received_by uuid not null default auth.uid() references public.profiles, created_at timestamptz not null default now());
create table public.clinical_notes(id uuid primary key default gen_random_uuid(), appointment_id uuid not null references public.appointments, specialist_id uuid not null references public.specialists, content text not null, created_at timestamptz not null default now());
create table public.notifications(id uuid primary key default gen_random_uuid(), recipient_id uuid not null references public.profiles, message text not null, read boolean not null default false, created_at timestamptz not null default now());
create table public.audit_logs(id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles, action text not null, entity text not null, record_id uuid, created_at timestamptz not null default now());
create table public.center_settings(id uuid primary key default gen_random_uuid(), name text not null default 'مركز إدراك للتعليم والتمكين', timezone text not null default 'Asia/Gaza', currency text not null default 'ILS', logo_url text, created_at timestamptz not null default now());
insert into public.center_settings default values;
create function public.validate_appointment() returns trigger language plpgsql security definer set search_path=public as $$
declare local_start timestamp; local_end timestamp; tz text;
begin
 new.ends_at := new.starts_at + make_interval(mins=>new.duration);
 if tg_op='UPDATE' and exists(select 1 from payments where appointment_id=new.id) and (new.patient_id<>old.patient_id or new.fee < (select coalesce(sum(amount),0) from payments where appointment_id=new.id) or new.status in ('cancelled','rescheduled')) then raise exception 'Paid appointments cannot be cancelled, transferred or reduced below paid amount'; end if;
 if new.status in ('cancelled','rescheduled') then return new; end if;
 if not exists(select 1 from patients where id=new.patient_id and active) or not exists(select 1 from specialists where id=new.specialist_id and active) or not exists(select 1 from services where id=new.service_id and active) then raise exception 'Inactive patient, specialist or service'; end if;
 select timezone into tz from center_settings limit 1;
 local_start:=new.starts_at at time zone coalesce(tz,'Asia/Gaza'); local_end:=new.ends_at at time zone coalesce(tz,'Asia/Gaza');
 if local_start::date<>local_end::date or not exists(select 1 from working_hours where specialist_id=new.specialist_id and day_of_week=extract(dow from local_start) and start_time<=local_start::time and end_time>=local_end::time) then raise exception 'Outside specialist working hours'; end if;
 if tg_op='UPDATE' and new.fee < (select coalesce(sum(amount),0) from payments where appointment_id=new.id) then raise exception 'Fee cannot be less than paid amount'; end if;
 return new;
end $$;
create trigger appointment_validation before insert or update on public.appointments for each row execute function public.validate_appointment();
create function public.validate_payment() returns trigger language plpgsql security definer set search_path=public as $$
declare ap public.appointments; paid numeric;
begin
 select * into ap from appointments where id=new.appointment_id for update;
 if ap.id is null or ap.patient_id<>new.patient_id or ap.status in ('cancelled','rescheduled') then raise exception 'Invalid appointment'; end if;
 select coalesce(sum(amount),0) into paid from payments where appointment_id=new.appointment_id;
 if paid+new.amount>ap.fee then raise exception 'Payment exceeds remaining balance'; end if;
 new.received_by:=auth.uid(); return new;
end $$;
create trigger payment_validation before insert on public.payments for each row execute function public.validate_payment();
create function public.audit_change() returns trigger language plpgsql security definer set search_path=public as $$ begin insert into audit_logs(actor_id,action,entity,record_id) values(auth.uid(),tg_op,tg_table_name,coalesce(new.id,old.id)); return coalesce(new,old); end $$;
create function public.owns_specialist(sid uuid) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from specialists where id=sid and profile_id=auth.uid() and active) and public.staff_role()='specialist' $$;
create function public.can_view_patient(pid uuid) returns boolean language sql stable security definer set search_path=public as $$ select public.staff_role() in ('admin','reception') or exists(select 1 from appointments where patient_id=pid and public.owns_specialist(specialist_id)) $$;
-- Column changes by specialists are restricted even when RLS permits their row.
create function public.restrict_specialist_update() returns trigger language plpgsql set search_path=public as $$ begin
 if public.staff_role()='specialist' and (to_jsonb(new)-'attendance'-'status') is distinct from (to_jsonb(old)-'attendance'-'status') then raise exception 'Specialists may only change attendance and status'; end if;
 if public.staff_role()='specialist' and new.status not in (old.status,'completed') then raise exception 'Status not permitted'; end if;
 return new; end $$;
create trigger a_restrict_update before update on public.appointments for each row execute function public.restrict_specialist_update();
do $$ declare t text; begin foreach t in array array['profiles','patients','specialists','services','working_hours','appointments','payments','clinical_notes','notifications','audit_logs','center_settings'] loop execute format('alter table public.%I enable row level security',t); end loop;
foreach t in array array['patients','specialists','services','working_hours','appointments','payments','clinical_notes','profiles','center_settings'] loop execute format('create trigger audit_record after insert or update or delete on public.%I for each row execute function public.audit_change()',t); end loop; end $$;
create policy profiles_read on profiles for select to authenticated using(id=auth.uid() or public.staff_role()='admin');
create policy profiles_admin on profiles for all to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
create policy patients_read on patients for select to authenticated using(public.can_view_patient(id));
create policy patients_insert on patients for insert to authenticated with check(public.staff_role() in ('admin','reception'));
create policy patients_update on patients for update to authenticated using(public.staff_role() in ('admin','reception')) with check(public.staff_role() in ('admin','reception'));
create policy specialists_read on specialists for select to authenticated using(public.staff_role() is not null);
create policy specialists_write on specialists for all to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
create policy services_read on services for select to authenticated using(public.staff_role() is not null);
create policy services_write on services for all to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
create policy hours_read on working_hours for select to authenticated using(public.staff_role() is not null);
create policy hours_write on working_hours for all to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
create policy appointments_read on appointments for select to authenticated using(public.staff_role() in ('admin','reception') or public.owns_specialist(specialist_id));
create policy appointments_insert on appointments for insert to authenticated with check(public.staff_role() in ('admin','reception'));
create policy appointments_update on appointments for update to authenticated using(public.staff_role() in ('admin','reception') or public.owns_specialist(specialist_id)) with check(public.staff_role() in ('admin','reception') or public.owns_specialist(specialist_id));
create policy payments_read on payments for select to authenticated using(public.staff_role() in ('admin','reception'));
create policy payments_insert on payments for insert to authenticated with check(public.staff_role() in ('admin','reception'));
create policy clinical_read on clinical_notes for select to authenticated using(public.owns_specialist(specialist_id));
create policy clinical_insert on clinical_notes for insert to authenticated with check(public.owns_specialist(specialist_id) and exists(select 1 from appointments where id=appointment_id and specialist_id=clinical_notes.specialist_id));
create policy notification_read on notifications for select to authenticated using(recipient_id=auth.uid() and public.staff_role() is not null);
create policy notification_update on notifications for update to authenticated using(recipient_id=auth.uid() and public.staff_role() is not null) with check(recipient_id=auth.uid());
create policy audit_read on audit_logs for select to authenticated using(public.staff_role()='admin');
create policy settings_read on center_settings for select to authenticated using(public.staff_role() is not null);
create policy settings_write on center_settings for update to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
-- Every cancellation and time change produces an internal staff notification.
create function public.notify_appointment_change() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if new.status is distinct from old.status or new.starts_at is distinct from old.starts_at then
 insert into notifications(recipient_id,message) select p.id,
 case when new.status='cancelled' then 'تم إلغاء الموعد رقم ' when new.starts_at<>old.starts_at or new.status='rescheduled' then 'تم تعديل وقت الموعد رقم ' else 'تم تحديث حالة الموعد رقم ' end || left(new.id::text,8)
 from profiles p where p.active and (p.role in ('admin','reception') or exists(select 1 from specialists s where s.id=new.specialist_id and s.profile_id=p.id));
 end if;return new;
end $$;
create trigger appointment_notification after update on appointments for each row execute function public.notify_appointment_change();
create function public.notification_read_only() returns trigger language plpgsql as $$ begin
 if new.recipient_id<>old.recipient_id or new.message<>old.message or new.created_at<>old.created_at then raise exception 'Notification content is immutable'; end if;return new;end $$;
create trigger notification_protection before update on notifications for each row execute function public.notification_read_only();
create function public.protect_currency() returns trigger language plpgsql security definer set search_path=public as $$ begin
 if new.currency<>old.currency and exists(select 1 from appointments) then raise exception 'Currency cannot change after appointments are recorded'; end if;return new;end $$;
create trigger currency_protection before update on center_settings for each row execute function public.protect_currency();
create index patients_name_idx on patients(full_name);
create index patients_phone_idx on patients(phone);
create index appointments_date_idx on appointments(starts_at);
create index appointments_patient_idx on appointments(patient_id);
create index payments_appointment_idx on payments(appointment_id);
create index specialists_profile_idx on specialists(profile_id);
create index notifications_recipient_idx on notifications(recipient_id);
insert into services(name,description) values ('علاج النطق واللغة','تنمية مهارات التواصل والنطق'),('تعديل السلوك','دعم السلوك الإيجابي'),('صعوبات التعلم','دعم المهارات التعليمية'),('الإرشاد الأسري','تمكين الأسرة وتقديم الدعم');
create table public.appointment_history(id uuid primary key default gen_random_uuid(), appointment_id uuid not null references public.appointments, actor_id uuid references public.profiles, previous_start timestamptz, new_start timestamptz not null, previous_status text, new_status text not null, attendance text not null, created_at timestamptz not null default now());
alter table public.appointment_history enable row level security;
create policy history_read on appointment_history for select to authenticated using(exists(select 1 from appointments a where a.id=appointment_id));
create index appointment_history_appointment_idx on appointment_history(appointment_id);
create function public.record_appointment_history() returns trigger language plpgsql security definer set search_path=public as $$ begin
 insert into appointment_history(appointment_id,actor_id,previous_start,new_start,previous_status,new_status,attendance) values(new.id,auth.uid(),case when tg_op='UPDATE' then old.starts_at end,new.starts_at,case when tg_op='UPDATE' then old.status end,new.status,new.attendance);return new;end $$;
create trigger appointment_history_record after insert or update on appointments for each row execute function public.record_appointment_history();
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;
commit;
