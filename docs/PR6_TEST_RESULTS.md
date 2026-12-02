# نتائج PR6 المنفّذة فعليًا

- npm test: **222/222**، دون فشل أو اختبارات متخطاة.
- npm run typecheck: ناجح.
- npm run build: ناجح، Next.js 16 production.
- npm audit --omit=dev: صفر ثغرات إنتاجية معروفة وقت التنفيذ.
- npm run test:ui: ناجح؛ RTL وتنقل وشاشة إعداد وحقول دخول وأزرار معطلة، 1440px و390px، بما فيها المصروفات.
- npm run test:accessibility: **10/10** فحوص focus/ESC/طباعة/escaping.
- npm run test:enterprise-ui: **8/8** فحوص للمكونات الحقيقية بواجهات HTTP تمثيلية.
- npm run test:http: **22/22** على الخادم المحلي، تشمل منع Origin/CSRF للرسائل والملفات ومنع تنزيل مجهول.
- Lighthouse الأخير لشاشة الإعداد المحلية: **P92 / A95 / BP96**. ليست بيانات 5000 موعد أو جلسة مستضافة.
- grep: لا service_role داخل app/lib/components؛ لا RESEND_API_KEY أو api.resend.com في حزم المتصفح .next/static.
- الترحيلات 001–007 مطابقة لما قبل PR6؛ التغيير الإضافي الوحيد هو 008.

## حدود الاختبارات

المخطط الحالي حتى 008 يُختبر في enterprise-database بحسابين، مع جداول Storage تمثيلية وسياسات SQL حقيقية في PGlite. الاختبارات التاريخية حتى 003 وحتى 007 محفوظة منفصلة عمدًا. لا Supabase مستضافًا ولا تسليم Resend فعليًا ولا شبكة WhatsApp في هذه النتائج. المزود وواجهات رفع الملفات في اختبارات المكونات mocked؛ لم تُرسل رسائل ولم تُرفع بيانات أشخاص حقيقيين.

## قائمة npm test المرقّمة من TAP

001. `write permission admin/expenses`
002. `write permission admin/message_templates`
003. `write permission admin/notifications`
004. `write permission admin/patients`
005. `write permission admin/specialists`
006. `write permission admin/services`
007. `write permission admin/appointments`
008. `write permission admin/payments`
009. `write permission admin/working_hours`
010. `write permission admin/profiles`
011. `write permission admin/center_settings`
012. `write permission reception/expenses`
013. `write permission reception/message_templates`
014. `write permission reception/notifications`
015. `write permission reception/patients`
016. `write permission reception/specialists`
017. `write permission reception/services`
018. `write permission reception/appointments`
019. `write permission reception/payments`
020. `write permission reception/working_hours`
021. `write permission reception/profiles`
022. `write permission reception/center_settings`
023. `write permission specialist/expenses`
024. `write permission specialist/message_templates`
025. `write permission specialist/notifications`
026. `write permission specialist/patients`
027. `write permission specialist/specialists`
028. `write permission specialist/services`
029. `write permission specialist/appointments`
030. `write permission specialist/payments`
031. `write permission specialist/working_hours`
032. `write permission specialist/profiles`
033. `write permission specialist/center_settings`
034. `write permission unknown/expenses`
035. `write permission unknown/message_templates`
036. `write permission unknown/notifications`
037. `write permission unknown/patients`
038. `write permission unknown/specialists`
039. `write permission unknown/services`
040. `write permission unknown/appointments`
041. `write permission unknown/payments`
042. `write permission unknown/working_hours`
043. `write permission unknown/profiles`
044. `write permission unknown/center_settings`
045. `unknown entity is denied admin/audit_logs`
046. `unknown entity is denied admin/clinical_notes`
047. `unknown entity is denied admin/toString`
048. `unknown entity is denied admin/__proto__`
049. `unknown entity is denied reception/audit_logs`
050. `unknown entity is denied reception/clinical_notes`
051. `unknown entity is denied reception/toString`
052. `unknown entity is denied reception/__proto__`
053. `unknown entity is denied specialist/audit_logs`
054. `unknown entity is denied specialist/clinical_notes`
055. `unknown entity is denied specialist/toString`
056. `unknown entity is denied specialist/__proto__`
057. `security response header Content-Security-Policy`
058. `security response header X-Frame-Options`
059. `security response header Referrer-Policy`
060. `security response header Permissions-Policy`
061. `security response header Strict-Transport-Security`
062. `security response header X-Content-Type-Options`
063. `security response header Cache-Control`
064. `CSP uses a per-response nonce and forbids script unsafe-inline`
065. `production CSP has no eval allowance`
066. `client-supplied payment timestamp is rejected`
067. `rate storage failure fails closed`
068. `client mutation helper rejects absolute, protocol-relative and backslash URLs`
069. `simultaneous UI writes share bootstrap, submit the token, and never retry mutations`
070. `failed CSRF bootstrap prevents the mutation entirely`
071. `004 preserves former specialist account and changes role to reception`
072. `RLS 1 reception reads only payments for appointments it created`
073. `RLS 2 reception cannot read audit logs`
074. `RLS 3 reception cannot edit settings`
075. `RLS 4 reception cannot change another profile`
076. `RLS 5 admin sees both payment owners`
077. `RLS reception cannot insert payment for another creator appointment`
078. `clinical records reject even privileged writes at trigger level`
079. `removed specialist role cannot be assigned again`
080. `appointment creator is immutable`
081. `DB cannot disable last active admin`
082. `DB cannot demote last active admin`
083. `DB cannot delete last active admin`
084. `DB permits disabling an admin when another active admin exists`
085. `DB rejects backdated payments without trusting API validation`
086. `payment RPC repeats one key without duplicating payment`
087. `payment RPC rejects same key with changed amount`
088. `payment RPC rejects missing key`
089. `rate counter scopes cannot be selected by caller`
090. `API rate counter permits exactly 60 requests even if caller asks for more`
091. `login rate counter permits exactly five requests`
092. `rate counters are not directly readable by reception`
093. `financial summary includes every RLS-visible payment, independent of pagination`
094. `financial summary cannot leak another creator payments to reception`
095. `008 refuses existing excess accounts without deleting them`
096. `migrations seed seven editable services, with no invented prices`
097. `anonymous users cannot read or create patient data`
098. `reception can create, update, archive and search a patient but cannot change its own role`
099. `specialist sees only assigned patients and appointments; no finances or audit`
100. `unassigned specialist cannot see another specialist appointment or patient`
101. `database automatically computes end time`
102. `database prevents specialist overlap, patient overlap and outside working hours`
103. `partial payments are exact; overpayments, mismatches, fee reductions rejected`
104. `clinical notes isolated from reception, admin and other specialists`
105. `admin manages services, working hours, role assignments and reads immutable audit metadata`
106. `disabled staff lose all sensitive access`
107. `paid appointments cannot be cancelled or transferred`
108. `appointment history is append-only and cancellation notifications are delivered`
109. `admin service, specialist and working-hours lifecycle`
110. `child, adult and family files are supported with constrained types`
111. `only admin can edit center identity and contact details`
112. `every explicit orderBy column exists after all migrations`
113. `database exceptions expose stable SQLSTATE codes for scheduling and finance`
114. `money uses integer minor units, including partial payments`
115. `half-open intervals permit adjacent sessions`
116. `API permission matrix`
117. `negative payments, excessive duration and invalid role fail validation`
118. `child and family types validated without requiring a diagnosis`
119. `008 keeps exactly two Auth accounts and one profile for each role`
120. `third Auth account rejected by DB even through privileged insertion`
121. `disabled reception still occupies its sole account slot`
122. `roles cannot be swapped or changed to create more accounts`
123. `last-admin protection remains intact after account limit`
124. `official identity defaults match the supplied center profile verbatim`
125. `official service wording: علاج النطق واللغة`
126. `official service wording: تعديل السلوك`
127. `official service wording: صعوبات التعلم`
128. `official service wording: الإرشاد الأسري`
129. `reception can maintain new beneficiary fields and relationships`
130. `anonymous visitor cannot read beneficiaries`
131. `reception cannot change service prices`
132. `reception cannot override appointment fees`
133. `reception can collect payment for an appointment created by director`
134. `same payment key returns same numbered receipt, not another payment`
135. `reception cannot delete payments`
136. `explicit receipt numbers cannot be injected`
137. `director can record exact expense amounts`
138. `reception cannot read expenses`
139. `reception cannot insert expenses`
140. `negative and NaN expenses rejected by DB`
141. `financial report computes numeric net exactly`
142. `reception cannot call net-income RPC`
143. `anonymous cannot invoke financial report`
144. `reception cannot read audit log`
145. `reception cannot update center identity`
146. `reception can read template but cannot change it`
147. `director can manage reminder template`
148. `private storage bucket enforces size and MIME allowlist`
149. `reception can reserve a private beneficiary attachment`
150. `anonymous cannot read private storage objects`
151. `storage upload without matching file reservation denied`
152. `pending attachment is not readable by a different account`
153. `ready attachment is available to both internal roles`
154. `attachment metadata cannot be redirected to another object`
155. `reception cannot delete ready storage objects`
156. `upload size and MIME constraints cannot be bypassed in metadata`
157. `outbound message attempts have actor-scoped idempotency keys`
158. `WhatsApp Palestinian number normalization: 0569296716`
159. `WhatsApp Palestinian number normalization: +970569296716`
160. `WhatsApp Palestinian number normalization: 00970569296716`
161. `WhatsApp Palestinian number normalization: +970 (56) 929-6716`
162. `invalid WhatsApp input rejected: javascript:alert(1)`
163. `invalid WhatsApp input rejected: 123`
164. `invalid WhatsApp input rejected: +0000000000000`
165. `invalid WhatsApp input rejected: https://evil.example`
166. `WhatsApp query is encoded, not interpreted as URL parameters`
167. `only recognized template placeholders are expanded`
168. `templates containing unknown placeholders fail validation`
169. `reminders use guardian identity and Palestine timezone, not diagnoses`
170. `attachment magic bytes accepted: application/pdf`
171. `attachment magic bytes accepted: image/png`
172. `attachment magic bytes accepted: image/jpeg`
173. `attachment magic bytes accepted: image/webp`
174. `HTML pretending to be attachment rejected: text/html`
175. `HTML pretending to be attachment rejected: image/svg+xml`
176. `HTML pretending to be attachment rejected: application/pdf`
177. `HTML pretending to be attachment rejected: image/png`
178. `oversized and empty attachments rejected`
179. `request body is bounded even without Content-Length`
180. `bounded request reader preserves valid payload`
181. `expense accepts exact decimal minor units, rejects fractional minor units`
182. `profile creation and immutable expense editing rejected at validation boundary`
183. `reception cannot write protected PR6 entity expenses`
184. `reception cannot write protected PR6 entity message_templates`
185. `reception cannot write protected PR6 entity services`
186. `reception cannot write protected PR6 entity profiles`
187. `reception cannot write protected PR6 entity center_settings`
188. `reception cannot write protected PR6 entity specialists`
189. `reception cannot write protected PR6 entity working_hours`
190. `Resend request is server-configured, plain text and idempotent (mocked provider)`
191. `invalid page -1 defaults safely`
192. `invalid page 0 defaults safely`
193. `invalid page NaN defaults safely`
194. `invalid page 1.1 defaults safely`
195. `invalid page Infinity defaults safely`
196. `invalid page 100001 defaults safely`
197. `invalid page undefined defaults safely`
198. `page 1 has exact non-overlapping 50 row range`
199. `page 2 has exact non-overlapping 50 row range`
200. `page 3 has exact non-overlapping 50 row range`
201. `page 99 has exact non-overlapping 50 row range`
202. `month bounds are Palestine midnight for 2026-01`
203. `month bounds are Palestine midnight for 2026-03`
204. `month bounds are Palestine midnight for 2026-10`
205. `month bounds are Palestine midnight for 2026-12`
206. `month bounds are Palestine midnight for 2028-02`
207. `appointment indexes preserve all patient/specialist/status buckets and Gaza dates`
208. `empty appointment indexes have no phantom entries`
209. `same-origin discovery supports local Host and HTTPS proxy host/protocol pairs`
210. `configured SITE_URL is authoritative over forged proxy and Host headers`
211. `missing, opaque, malformed, credentialed and multi-valued origins are denied`
212. `signed double-submit token rejects missing parts, tampering, expiration and other secrets`
213. `cookie scopes are host-only in production`
214. `mutation gate requires both same origin and valid signed cookie/header`
215. `CSRF bootstrap reuses a valid HttpOnly cookie and prohibits cross-site reads`
216. `API and logout reject hostile Origin before missing database configuration`
217. `production CSRF fails closed without a strong shared secret and uses Secure host cookies`
218. `UUID validation rejects arbitrary hyphens, malformed grouping, null and empty ids`
219. `self-account guard runs on parsed fields and rejects invalid types before business rules`
220. `input is a JSON object; protected ledgers and unsafe logos are rejected`
221. `error mapping depends solely on SQLSTATE, not localized database messages`
222. `all six previously reported missing workspace helpers are declared`

## فحوص Enterprise UI — 8

1. ظهور حقول المستفيد الجديدة والموافقة.
2. تفاعل الجنس والعنوان وحفظهما في حالة النموذج.
3. لا اختيار دور أو إنشاء حساب ضمن تعديل الحساب.
4. رابط WhatsApp يشفّر مسودة ولي الأمر إلى الرقم الصحيح؛ لا إرسال شبكي.
5. الإيميل يدوي بمفتاح محاولة واحد ومنع نقر مزدوج (endpoint تمثيلي).
6. الرفع multipart والتنزيل من مسار مصادق عليه (endpoint تمثيلي).
7. الإيصال IDR-00000042 يحمل بيانات المركز الرسمية.
8. لا أخطاء JavaScript في سيناريوهات المكونات.

## فحوص HTTP — 22

1–12. ثلاثة اختبارات لكل من API، logout، files، messages: رفض Origin العدائي والمفقود وtoken المفقود.
13. cookie الحماية HttpOnly/Secure/Strict/__Host.
14–15. Origin وCSRF صالحان يصلان إلى حاجز قاعدة غير معدّة (503) للكتابة/logout.
16. nonce مختلف لكل استجابة ومثبت على السكربتات.
17–20. رؤوس الأمان لصفحة الدخول وCSRF وصورة وصفحة 404.
21–22. رفض قائمة المرفقات وتنزيل ملف دون جلسة (401).

فحوص الوصولية العشرة تشمل دخول focus، التفاف Tab/Shift+Tab، inert، ESC وإعادة focus، منع الإغلاق أثناء busy، escaping في الإيصال، استدعاء الطباعة وظهور الإيصال وحده في CSS الطباعة.
