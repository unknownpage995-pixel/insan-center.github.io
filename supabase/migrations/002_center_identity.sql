-- Additive upgrade: apply after 001_core.sql, including on existing installations.
begin;
alter table public.center_settings
 add column tagline text not null default 'من الإدراك تبدأ الرحلة' check(length(tagline)<=200),
 add column phone text check(length(phone)<=40),
 add column address text check(length(address)<=300);
alter table public.patients add column beneficiary_type text not null default 'child' check(beneficiary_type in ('child','adult','family'));
-- User-requested service categories; no prices or child/family records are invented.
insert into public.services(name,description,duration,price) values
 ('الدعم النفسي','جلسات دعم نفسي يقدمها الأخصائي المخوّل',45,null),
 ('العلاج الحركي','متابعة المهارات الحركية حسب خطة الأخصائي',45,null),
 ('دعم الانتباه وفرط الحركة','دعم مهارات الانتباه والتنظيم الذاتي حسب تقييم الأخصائي',45,null)
on conflict(name) do nothing;
commit;
