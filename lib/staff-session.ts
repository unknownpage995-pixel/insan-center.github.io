import { db, configured } from "./supabase";
export async function staffSession() {
  if (!configured()) return null;
  const client = await db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return null;
  const { data: profile } = await client
    .from("profiles")
    .select("id,role,active")
    .eq("id", user.id)
    .single();
  if (!profile?.active || !["admin", "reception"].includes(profile.role))
    return null;
  return { client, user, profile };
}
