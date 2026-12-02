begin;
-- Fail closed: never delete existing accounts automatically to meet the quota.
do $$ begin
 if (select count(*) from auth.users)>2 or exists(select 1 from public.profiles group by role having count(*)>1) then
  raise exception using errcode='I0020',message='Only one admin and one reception account allowed. Review existing accounts before migration.';
 end if;
end $$;
create table public.account_quota(id boolean primary key check(id),version bigint not null default 0);
insert into public.account_quota values(true,0);
alter table public.account_quota enable row level security;
revoke all on public.account_quota from public,anon,authenticated;
create function public.enforce_two_accounts() returns trigger language plpgsql security definer set search_path=public as $$ begin
 update public.account_quota set version=version+1 where id;
 if (select count(*) from auth.users)>=2 then raise exception using errcode='I0020',message='Internal system: maximum two Auth accounts'; end if;return new;
end $$;
create trigger idrak_two_accounts before insert on auth.users for each row execute function public.enforce_two_accounts();
alter table public.profiles add constraint one_account_per_role unique(role);
-- No role changes or additional slots through the application. Manage existing names/status only.
create function public.lock_staff_role() returns trigger language plpgsql as $$ begin
 if new.id<>old.id or new.role<>old.role then raise exception using errcode='I0020',message='Account slots have fixed roles';end if;return new;
end $$;
create trigger lock_staff_role before update on public.profiles for each row execute function public.lock_staff_role();
alter table public.patients add column gender text check(gender in ('male','female','unspecified')),
 add column address text check(length(address)<=300),
 add column requested_service_id uuid references public.services,
 add column responsible_specialist_id uuid references public.specialists,
 add column guardian_email text check(length(guardian_email)<=254),
 add column communication_consent boolean not null default false;
alter table public.payments add column receipt_no bigint generated always as identity unique;
grant usage,select on sequence public.payments_receipt_no_seq to authenticated;
-- Reception operates appointments/beneficiaries/collections; catalogs/prices are admin-only.
drop policy services_write on public.services;
drop policy specialists_write on public.specialists;
drop policy hours_write on public.working_hours;
create policy services_write on public.services for all to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
create policy specialists_write on public.specialists for all to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
create policy hours_write on public.working_hours for all to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
drop policy payments_read on public.payments;
drop policy payments_insert on public.payments;
create policy payments_read on public.payments for select to authenticated using(public.staff_role() in ('admin','reception'));
create policy payments_insert on public.payments for insert to authenticated with check(public.staff_role() in ('admin','reception'));
create table public.expenses(id uuid primary key default gen_random_uuid(),description text not null check(length(description) between 2 and 300),category text not null check(length(category) between 2 and 80),amount numeric(12,2) not null check(amount>0 and amount<1000000 and amount<>'NaN'::numeric),incurred_on date not null,created_by uuid not null default auth.uid() references public.profiles, idempotency_key uuid not null,created_at timestamptz not null default now(),unique(created_by,idempotency_key));
alter table public.expenses enable row level security;
create policy expenses_read on public.expenses for select to authenticated using(public.staff_role()='admin');
create policy expenses_insert on public.expenses for insert to authenticated with check(public.staff_role()='admin' and created_by=auth.uid());
create trigger audit_record after insert on public.expenses for each row execute function public.audit_change();
create index expenses_date_idx on public.expenses(incurred_on,id);
create function public.financial_report(p_month text) returns jsonb language plpgsql stable security invoker set search_path=public as $$
declare revenue numeric;cost numeric;begin
 if public.staff_role()<>'admin' or public.staff_role() is null then raise exception using errcode='42501',message='Admin only';end if;
 if p_month is null or p_month!~'^(20[0-9]{2}|2100)-(0[1-9]|1[0-2])$' then raise exception using errcode='22023',message='Invalid month';end if;
 select coalesce(sum(amount),0) into revenue from payments where to_char(created_at at time zone 'Asia/Gaza','YYYY-MM')=p_month;
 select coalesce(sum(amount),0) into cost from expenses where to_char(incurred_on,'YYYY-MM')=p_month;
 return jsonb_build_object('revenue',revenue::text,'expenses',cost::text,'net',(revenue-cost)::text);end $$;
revoke all on function public.financial_report(text) from public,anon;
grant execute on function public.financial_report(text) to authenticated;
create table public.message_templates(id uuid primary key default gen_random_uuid(),key text not null unique check(key='appointment_reminder'),subject text not null check(length(subject) between 1 and 160),body text not null check(length(body) between 1 and 2000),created_at timestamptz not null default now());
insert into public.message_templates(key,subject,body) values('appointment_reminder','تذكير بموعد — مركز إدراك','مرحبًا {{name}}، نذكّركم بموعدكم لدى {{center}} بتاريخ {{date}} الساعة {{time}}. للاستفسار: {{phone}}. من الإدراك تبدأ الرحلة');
alter table public.message_templates enable row level security;
create policy templates_read on public.message_templates for select to authenticated using(public.staff_role() in ('admin','reception'));
create policy templates_update on public.message_templates for update to authenticated using(public.staff_role()='admin') with check(public.staff_role()='admin');
create trigger audit_record after update on public.message_templates for each row execute function public.audit_change();
create table public.message_deliveries(id uuid primary key default gen_random_uuid(),appointment_id uuid not null references public.appointments,actor_id uuid not null default auth.uid() references public.profiles,idempotency_key uuid not null,status text not null default 'pending' check(status in ('pending','sent','failed','unknown')),created_at timestamptz not null default now(),unique(actor_id,idempotency_key));
alter table public.message_deliveries enable row level security;
create policy deliveries_read on public.message_deliveries for select to authenticated using(public.staff_role()='admin' or actor_id=auth.uid() and public.staff_role()='reception');
create policy deliveries_insert on public.message_deliveries for insert to authenticated with check(actor_id=auth.uid() and public.staff_role() in ('admin','reception'));
create policy deliveries_update on public.message_deliveries for update to authenticated using(actor_id=auth.uid() and public.staff_role() in ('admin','reception')) with check(actor_id=auth.uid());
create table public.patient_files(id uuid primary key default gen_random_uuid(),patient_id uuid not null references public.patients,object_path text not null unique,original_name text not null check(length(original_name) between 1 and 180),mime_type text not null check(mime_type in ('application/pdf','image/png','image/jpeg','image/webp')),size_bytes integer not null check(size_bytes between 1 and 3145728),uploaded_by uuid not null default auth.uid() references public.profiles,status text not null default 'pending' check(status in ('pending','ready')),created_at timestamptz not null default now(),check(split_part(object_path,'/',1)=patient_id::text));
alter table public.patient_files enable row level security;
create policy files_read on public.patient_files for select to authenticated using(public.staff_role() in ('admin','reception'));
create policy files_insert on public.patient_files for insert to authenticated with check(public.staff_role() in ('admin','reception') and uploaded_by=auth.uid() and status='pending');
create policy files_update on public.patient_files for update to authenticated using(uploaded_by=auth.uid() and status='pending' and public.staff_role() in ('admin','reception')) with check(uploaded_by=auth.uid() and status='ready');
create policy files_cleanup on public.patient_files for delete to authenticated using(uploaded_by=auth.uid() and status='pending' and public.staff_role() in ('admin','reception'));
create trigger audit_record after insert or update on public.patient_files for each row execute function public.audit_change();
create index patient_files_patient_idx on public.patient_files(patient_id,created_at desc,id);
-- Private bucket, never a public URL. Downloads go through the authenticated API.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('idrak-files','idrak-files',false,3145728,array['application/pdf','image/png','image/jpeg','image/webp']) on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy idrak_files_select on storage.objects for select to authenticated using(bucket_id='idrak-files' and public.staff_role() in ('admin','reception') and exists(select 1 from public.patient_files f where f.object_path=name and (f.status='ready' or f.status='pending' and f.uploaded_by=auth.uid())));
create policy idrak_files_insert on storage.objects for insert to authenticated with check(bucket_id='idrak-files' and public.staff_role() in ('admin','reception') and exists(select 1 from public.patient_files f where f.object_path=name and f.uploaded_by=auth.uid() and f.status='pending'));
create policy idrak_files_cleanup on storage.objects for delete to authenticated using(bucket_id='idrak-files' and public.staff_role() in ('admin','reception') and exists(select 1 from public.patient_files f where f.object_path=name and f.uploaded_by=auth.uid() and f.status='pending'));
-- Least privilege; no extra Auth account is provisioned by this migration.
grant select,insert on public.expenses to authenticated;
grant select,update on public.message_templates to authenticated;
grant select,insert,update on public.message_deliveries to authenticated;
grant select,insert,update,delete on public.patient_files to authenticated;

update public.center_settings set name='مركز إدراك للتعليم والتمكين',tagline='من الإدراك تبدأ الرحلة',phone='0569296716',address='رام الله – دوار الساعة – شارع مجمع فلسطين الطبي – برج الأمواج B5.';
alter table public.center_settings alter column currency set default 'ILS';
update public.center_settings set currency='ILS' where not exists(select 1 from public.appointments);
insert into public.services(name,description,duration,price) values('علاج النطق واللغة','خدمات متخصصة تهدف إلى تحسين قدرات التواصل والنطق واللغة لدى الأطفال والمستفيدين. (تشمل: علاج اضطرابات النطق، تنمية اللغة الاستقبالية والتعبيرية، علاج التأخر اللغوي، التعامل مع التأتأة).',45,null) on conflict(name) do update set description=excluded.description;
insert into public.services(name,description,duration,price) values('تعديل السلوك','خدمات تهدف إلى فهم السلوكيات التي يواجهها الطفل والعمل على تعديلها وتنمية السلوكيات الإيجابية. (تشمل: العناد، السلوك العدواني، نوبات الغضب، ضعف الانتباه، تنمية المهارات الاجتماعية، تنظيم الانفعالات).',45,null) on conflict(name) do update set description=excluded.description;
insert into public.services(name,description,duration,price) values('صعوبات التعلم','خدمات تعليمية تهدف إلى دعم الأطفال الذين يواجهون صعوبات في اكتساب المهارات الأكاديمية. (تشمل: دعم القراءة والكتابة، تنمية المهارات الحسابية، إعداد خطط تعليمية فردية).',45,null) on conflict(name) do update set description=excluded.description;
insert into public.services(name,description,duration,price) values('الإرشاد الأسري','خدمات تهدف إلى مساعدة الأسر على فهم احتياجات أطفالهم والتعامل مع التحديات اليومية. (تشمل: توعية أولياء الأمور، تحسين التواصل بين الوالدين والأطفال، تقديم إرشادات عملية).',45,null) on conflict(name) do update set description=excluded.description;
create function public.file_metadata_locked() returns trigger language plpgsql as $$ begin
 if (to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') then raise exception using errcode='42501',message='File metadata is immutable';end if;return new;
end $$;
create trigger file_metadata_locked before update on public.patient_files for each row execute function public.file_metadata_locked();
create function public.delivery_metadata_locked() returns trigger language plpgsql as $$ begin
 if (to_jsonb(new)-'status') is distinct from (to_jsonb(old)-'status') or old.status<>'pending' then raise exception using errcode='42501',message='Delivery is immutable';end if;return new;
end $$;
create trigger delivery_metadata_locked before update on public.message_deliveries for each row execute function public.delivery_metadata_locked();
create function public.reception_price_guard() returns trigger language plpgsql set search_path=public as $$
declare expected numeric;begin
 if public.staff_role()='reception' then
  if tg_op='INSERT' then select price into expected from public.services where id=new.service_id;
  elsif new.service_id<>old.service_id then select price into expected from public.services where id=new.service_id;
  else expected:=old.fee;end if;
  if expected is null or new.fee is distinct from expected then raise exception using errcode='I0021',message='Only admin can override prices';end if;
 end if;return new;end $$;
create trigger a_price_guard before insert or update on public.appointments for each row execute function public.reception_price_guard();
create or replace function public.payment_summary(p_month text) returns jsonb language sql stable security invoker set search_path=public as $$
 select jsonb_build_object(
 'all_total',case when public.staff_role()='admin' then coalesce(sum(amount),0) else null end,
 'day_total',coalesce(sum(amount) filter(where (created_at at time zone 'Asia/Gaza')::date=(now() at time zone 'Asia/Gaza')::date),0),
 'month_total',case when public.staff_role()='admin' then coalesce(sum(amount) filter(where to_char(created_at at time zone 'Asia/Gaza','YYYY-MM')=p_month),0) else null end
 ) from public.payments
$$;
create trigger audit_record after insert or update on public.message_deliveries for each row execute function public.audit_change();
commit;
