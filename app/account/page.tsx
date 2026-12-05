import { redirect } from "next/navigation";
import { db, configured } from "@/lib/supabase";
import LogoutForm from "@/components/logout-form";
import AccountSettings from "@/components/account/account-settings";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  if (!configured()) redirect("/login");
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("username,must_change_password,active,role")
    .eq("id", user.id)
    .single();
  if (profileError || !profile) redirect("/login");
  if (!profile.active) redirect("/login");
  if (!["admin", "reception"].includes(profile.role)) redirect("/login");
  if (profile.must_change_password) redirect("/account/password");

  return (
    <main className="account-page" dir="rtl">
      <header className="account-header">
        <div>
          <span className="eyebrow">إدارة الحساب</span>
          <h1>إعدادات الحساب والأمان</h1>
          <p>حدّث كلمة المرور وراجع بيانات حسابك المسجل.</p>
        </div>
        <div className="account-header-actions">
          <a className="secondary" href="/">
            العودة إلى مساحة العمل
          </a>
          <LogoutForm />
        </div>
      </header>
      <AccountSettings username={profile.username || ""} />
    </main>
  );
}
