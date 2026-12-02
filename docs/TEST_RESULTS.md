# الاختبارات المنفّذة فعليًا — 2026-12-02

## نتيجة كل مرحلة

| المرحلة | npm test | typecheck | build | audit --omit=dev |
|---|---:|---|---|---|
| 2 | 50/50 | ناجح | ناجح | 0 ثغرات معروفة |
| 3 | 121/121 | ناجح | ناجح | 0 ثغرات معروفة |
| 4 | 139/139 | ناجح | ناجح | 0 ثغرات معروفة |
| 5 / النهائي | 141/141 | ناجح | ناجح | 0 ثغرات معروفة |

الأرقام التالية هي أسماء الاختبارات من مخرجات TAP الفعلية، وليست قائمة وعود.
`tests/database.test.ts` يحفظ اختبارات تاريخية للمخطط 001–003 فقط؛
`tests/current-database.test.ts` يختبر المخطط الحالي كاملًا حتى 007.
اختبارات PGlite لا تثبت Supabase Auth المستضاف أو التزامن من اتصالين مستقلين.

## npm test — 141/141

001. `write permission admin/notifications`
002. `write permission admin/patients`
003. `write permission admin/specialists`
004. `write permission admin/services`
005. `write permission admin/appointments`
006. `write permission admin/payments`
007. `write permission admin/working_hours`
008. `write permission admin/profiles`
009. `write permission admin/center_settings`
010. `write permission reception/notifications`
011. `write permission reception/patients`
012. `write permission reception/specialists`
013. `write permission reception/services`
014. `write permission reception/appointments`
015. `write permission reception/payments`
016. `write permission reception/working_hours`
017. `write permission reception/profiles`
018. `write permission reception/center_settings`
019. `write permission specialist/notifications`
020. `write permission specialist/patients`
021. `write permission specialist/specialists`
022. `write permission specialist/services`
023. `write permission specialist/appointments`
024. `write permission specialist/payments`
025. `write permission specialist/working_hours`
026. `write permission specialist/profiles`
027. `write permission specialist/center_settings`
028. `write permission unknown/notifications`
029. `write permission unknown/patients`
030. `write permission unknown/specialists`
031. `write permission unknown/services`
032. `write permission unknown/appointments`
033. `write permission unknown/payments`
034. `write permission unknown/working_hours`
035. `write permission unknown/profiles`
036. `write permission unknown/center_settings`
037. `unknown entity is denied admin/audit_logs`
038. `unknown entity is denied admin/clinical_notes`
039. `unknown entity is denied admin/toString`
040. `unknown entity is denied admin/__proto__`
041. `unknown entity is denied reception/audit_logs`
042. `unknown entity is denied reception/clinical_notes`
043. `unknown entity is denied reception/toString`
044. `unknown entity is denied reception/__proto__`
045. `unknown entity is denied specialist/audit_logs`
046. `unknown entity is denied specialist/clinical_notes`
047. `unknown entity is denied specialist/toString`
048. `unknown entity is denied specialist/__proto__`
049. `security response header Content-Security-Policy`
050. `security response header X-Frame-Options`
051. `security response header Referrer-Policy`
052. `security response header Permissions-Policy`
053. `security response header Strict-Transport-Security`
054. `security response header X-Content-Type-Options`
055. `security response header Cache-Control`
056. `CSP uses a per-response nonce and forbids script unsafe-inline`
057. `production CSP has no eval allowance`
058. `client-supplied payment timestamp is rejected`
059. `rate storage failure fails closed`
060. `client mutation helper rejects absolute, protocol-relative and backslash URLs`
061. `simultaneous UI writes share bootstrap, submit the token, and never retry mutations`
062. `failed CSRF bootstrap prevents the mutation entirely`
063. `004 preserves former specialist account and changes role to reception`
064. `RLS 1 reception reads only payments for appointments it created`
065. `RLS 2 reception cannot read audit logs`
066. `RLS 3 reception cannot edit settings`
067. `RLS 4 reception cannot change another profile`
068. `RLS 5 admin sees both payment owners`
069. `RLS reception cannot insert payment for another creator appointment`
070. `clinical records reject even privileged writes at trigger level`
071. `removed specialist role cannot be assigned again`
072. `appointment creator is immutable`
073. `DB cannot disable last active admin`
074. `DB cannot demote last active admin`
075. `DB cannot delete last active admin`
076. `DB permits disabling an admin when another active admin exists`
077. `DB rejects backdated payments without trusting API validation`
078. `payment RPC repeats one key without duplicating payment`
079. `payment RPC rejects same key with changed amount`
080. `payment RPC rejects missing key`
081. `rate counter scopes cannot be selected by caller`
082. `API rate counter permits exactly 60 requests even if caller asks for more`
083. `login rate counter permits exactly five requests`
084. `rate counters are not directly readable by reception`
085. `financial summary includes every RLS-visible payment, independent of pagination`
086. `financial summary cannot leak another creator payments to reception`
087. `migrations seed seven editable services, with no invented prices`
088. `anonymous users cannot read or create patient data`
089. `reception can create, update, archive and search a patient but cannot change its own role`
090. `specialist sees only assigned patients and appointments; no finances or audit`
091. `unassigned specialist cannot see another specialist appointment or patient`
092. `database automatically computes end time`
093. `database prevents specialist overlap, patient overlap and outside working hours`
094. `partial payments are exact; overpayments, mismatches, fee reductions rejected`
095. `clinical notes isolated from reception, admin and other specialists`
096. `admin manages services, working hours, role assignments and reads immutable audit metadata`
097. `disabled staff lose all sensitive access`
098. `paid appointments cannot be cancelled or transferred`
099. `appointment history is append-only and cancellation notifications are delivered`
100. `admin service, specialist and working-hours lifecycle`
101. `child, adult and family files are supported with constrained types`
102. `only admin can edit center identity and contact details`
103. `every explicit orderBy column exists after all migrations`
104. `database exceptions expose stable SQLSTATE codes for scheduling and finance`
105. `money uses integer minor units, including partial payments`
106. `half-open intervals permit adjacent sessions`
107. `API permission matrix`
108. `negative payments, excessive duration and invalid role fail validation`
109. `child and family types validated without requiring a diagnosis`
110. `invalid page -1 defaults safely`
111. `invalid page 0 defaults safely`
112. `invalid page NaN defaults safely`
113. `invalid page 1.1 defaults safely`
114. `invalid page Infinity defaults safely`
115. `invalid page 100001 defaults safely`
116. `invalid page undefined defaults safely`
117. `page 1 has exact non-overlapping 50 row range`
118. `page 2 has exact non-overlapping 50 row range`
119. `page 3 has exact non-overlapping 50 row range`
120. `page 99 has exact non-overlapping 50 row range`
121. `month bounds are Palestine midnight for 2026-01`
122. `month bounds are Palestine midnight for 2026-03`
123. `month bounds are Palestine midnight for 2026-10`
124. `month bounds are Palestine midnight for 2026-12`
125. `month bounds are Palestine midnight for 2028-02`
126. `appointment indexes preserve all patient/specialist/status buckets and Gaza dates`
127. `empty appointment indexes have no phantom entries`
128. `same-origin discovery supports local Host and HTTPS proxy host/protocol pairs`
129. `configured SITE_URL is authoritative over forged proxy and Host headers`
130. `missing, opaque, malformed, credentialed and multi-valued origins are denied`
131. `signed double-submit token rejects missing parts, tampering, expiration and other secrets`
132. `cookie scopes are host-only in production`
133. `mutation gate requires both same origin and valid signed cookie/header`
134. `CSRF bootstrap reuses a valid HttpOnly cookie and prohibits cross-site reads`
135. `API and logout reject hostile Origin before missing database configuration`
136. `production CSRF fails closed without a strong shared secret and uses Secure host cookies`
137. `UUID validation rejects arbitrary hyphens, malformed grouping, null and empty ids`
138. `self-account guard runs on parsed fields and rejects invalid types before business rules`
139. `input is a JSON object; protected ledgers and unsafe logos are rejected`
140. `error mapping depends solely on SQLSTATE, not localized database messages`
141. `all six previously reported missing workspace helpers are declared`

## Chromium — npm run test:ui

نجح على build الإنتاج النهائي: التنقل على سطح المكتب والهاتف، RTL، عدم تجاوز
العرض، أزرار الإعداد المعطلة، حقول الدخول، manifest، وعدم وجود أخطاء JavaScript.
كما تحقق من إرسال Origin وCSRF وcookie تلقائيًا مع تفعيل أمن المتصفح.

## npm run test:accessibility — 10/10 فحوص مستقلة

1. دخول focus إلى النافذة.
2. Shift+Tab يعيد إلى آخر عنصر.
3. Tab يعيد إلى أول عنصر.
4. الخلفية inert.
5. ESC يغلق ويعيد focus لزر الفتح.
6. إزالة inert عند الإغلاق.
7. منع ESC أثناء busy مع aria-busy.
8. الإيصال الفردي يعرض النصوص مع escaping دون إدراج script.
9. زر الطباعة يستدعي window.print.
10. CSS الطباعة يُظهر الإيصال ويخفي الأزرار.

هذه فحوص لمكونات React الحقيقية في fixture معزول، وليست رحلة مستخدم مسجّل الدخول.

## npm run test:http — 14/14

1–3. API يرفض Origin عدائيًا، Origin مفقودًا، وtoken مفقودًا (403).
4–6. logout يرفض الحالات الثلاث نفسها (403).
7. bootstrap يصدر cookie إنتاجية HttpOnly/Secure/Strict/__Host.
8–9. حماية صالحة تصل إلى حاجز DB غير المعدّة (503) في API وlogout.
10. nonce متغير بين الاستجابات ويظهر على script المرسوم من Next.
11–14. رؤوس الأمان موجودة على login وCSRF وصورة ثابتة وصفحة 404.

نُفّذ curl أيضًا بـ Origin=https://evil.example وكانت النتيجة HTTP 403.

## Lighthouse — آخر تشغيل فعلي

Performance **93**، Accessibility **95**، Best Practices **96**.
النطاق: شاشة الإعداد الفارغة على build إنتاج محلي مع إعداد Lighthouse المحمول
الافتراضي؛ ليس حسابًا مسجّلًا أو نشرًا مستضافًا أو 5000 موعد. النتائج تتفاوت
بين التشغيلات؛ الأرقام أعلاه لآخر تشغيل للنسخة النهائية.

## فحوص إضافية

- grep لا يجد service_role في app/ أو lib/ أو components/.
- 001_core.sql و002_center_identity.sql مطابقان لنسخة baseline d5c2ca7.
- git diff --check ناجح.
