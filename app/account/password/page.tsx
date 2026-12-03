import { redirect } from "next/navigation";
import { db, configured } from "@/lib/supabase";
import LogoutForm from "@/components/logout-form";
import AccountSettings from "@/components/account/account-settings";

export const dynamic = "force-dynamic";

export default async function RequiredPasswordChangePage() {
  if (!configured()) redirect("/login");
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await client
    .from("profiles")
    .select("username,must_change_password,active,role")
    .eq("id", user.id)
    .single();
  if (
    !profile?.active ||
    !["admin", "reception"].includes(profile.role)
  )
    redirect("/login");

  return (
    <main className="account-page">
      <header className="account-header">
        <div>
          <span className="eyebrow">إجراء مطلوب</span>
          <h1>تغيير كلمة المرور</h1>
          <p>عيّن كلمة مرور جديدة قبل متابعة استخدام النظام.</p>
        </div>
        <LogoutForm />
      </header>
      <AccountSettings username={profile.username || ""} passwordOnly />
    </main>
  );
}
