"use client";
import { useWorkspaceContext } from "@/components/workspace-context";
import { statusLabels } from "@/components/workspace-shared";
import { ShieldCheck } from "lucide-react";
export default function SettingsPage() {
  const { setup, profile, page, data, role, admin, currency, center, open } =
    useWorkspaceContext();
  return (
    <>
      {page === "settings" && admin && (
        <>
          <section className="panel profile-panel">
            <h2>هوية المركز والإعدادات</h2>
            <p>
              {data("center_settings")[0]?.name ||
                "مركز إدراك للتعليم والتمكين"}
            </p>
            <p>{center?.tagline || "من الإدراك تبدأ الرحلة"}</p>
            <p>
              هاتف المركز: {center?.phone || "لم يُضف بعد"} · العنوان:{" "}
              {center?.address || "لم يُضف بعد"}
            </p>
            <p className="muted">
              المنطقة الزمنية: فلسطين · Asia/Gaza | العملة: {currency}
            </p>
            <button
              disabled={setup}
              title={setup ? "اربط Supabase لتفعيل الإضافة" : undefined}
              className="primary"
              onClick={() =>
                open("center_settings", data("center_settings")[0])
              }
            >
              تعديل إعدادات المركز والشعار
            </button>
          </section>
          <section className="panel">
            <div className="panel-title">
              <div>
                <h2>الموظفون والصلاحيات</h2>
                <p>
                  حسابان ثابتان فقط: مديرة واحدة وموظفة استقبال واحدة. لا يوجد
                  زر لإنشاء حساب إضافي.
                </p>
              </div>
              <ShieldCheck size={22} />
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>الموظف</th>
                    <th>الصلاحية</th>
                    <th>الحالة</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {data("profiles").map((p) => (
                    <tr key={p.id}>
                      <td>{p.full_name}</td>
                      <td>{statusLabels[p.role]}</td>
                      <td>{p.active ? "نشط" : "معطل"}</td>
                      <td>
                        <button
                          disabled={setup}
                          title={
                            setup ? "اربط Supabase لتفعيل الإضافة" : undefined
                          }
                          className="link"
                          onClick={() => open("profiles", p)}
                        >
                          إدارة الصلاحيات
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel profile-panel">
            <h2>قوالب تذكير المواعيد</h2>
            <p>
              الرموز: {"{{name}}"} و{"{{date}}"} و{"{{time}}"} و{"{{center}}"} و
              {"{{phone}}"}. لا تضيفي معلومات علاجية.
            </p>
            {data("message_templates").map((t) => (
              <div key={t.id}>
                <h3>{t.subject}</h3>
                <p style={{ whiteSpace: "pre-wrap" }}>{t.body}</p>
                <button
                  disabled={setup}
                  className="secondary"
                  onClick={() => open("message_templates", t)}
                >
                  تعديل القالب
                </button>
              </div>
            ))}
          </section>
          <section className="panel profile-panel">
            <h2>الأمان والنسخ الاحتياطي</h2>
            <p>
              لا تُخزّن الأطفال والأهالي دون اتصال. يجب تفعيل النسخ الاحتياطي
              اليومي وPITR وسياسة الاحتفاظ في مشروع Supabase، واختبار الاستعادة
              قبل التشغيل.
            </p>
            <p>
              WhatsApp يدوي بعد المراجعة، والإيميل اختياري بعد ضبط Resend. لا
              توجد رسائل تلقائية.
            </p>
          </section>
        </>
      )}
    </>
  );
}
