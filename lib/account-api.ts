import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { db, configured } from "@/lib/supabase";
import type { z } from "zod";

type StaffProfile = {
  id: string;
  role: string;
  active: boolean;
  username: string | null;
  must_change_password: boolean;
};

export type AccountContext = {
  client: SupabaseClient;
  user: User;
  profile: StaffProfile;
};

export async function accountContext(): Promise<
  AccountContext | NextResponse
> {
  if (!configured())
    return NextResponse.json(
      { error: "يجب ربط قاعدة البيانات أولاً." },
      { status: 503 },
    );

  const client = await db();
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();
  if (userError || !user)
    return NextResponse.json(
      { error: "يرجى تسجيل الدخول." },
      { status: 401 },
    );

  const { data: profile, error } = await client
    .from("profiles")
    .select("id,role,active,username,must_change_password")
    .eq("id", user.id)
    .single();
  if (error || !profile)
    return NextResponse.json(
      { error: "تعذّر التحقق من الحساب. حاول مجددًا." },
      { status: 503 },
    );
  if (
    !profile.active ||
    !["admin", "reception"].includes(profile.role)
  )
    return NextResponse.json(
      { error: "هذا الحساب غير مخوّل لإدارة بيانات الحساب." },
      { status: 403 },
    );

  return { client, user, profile: profile as StaffProfile };
}

export async function validatedBody<T extends z.ZodType>(
  req: NextRequest,
  schema: T,
): Promise<{ data: z.infer<T> } | { response: NextResponse }> {
  if (
    !req.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    return {
      response: NextResponse.json(
        { error: "صيغة الطلب غير مدعومة." },
        { status: 415 },
      ),
    };

  if (Number(req.headers.get("content-length") || 0) > 4096)
    return {
      response: NextResponse.json(
        { error: "حجم الطلب كبير." },
        { status: 413 },
      ),
    };

  let body: unknown;
  try {
    const text = await req.text();
    if (Buffer.byteLength(text) > 4096)
      return {
        response: NextResponse.json(
          { error: "حجم الطلب كبير." },
          { status: 413 },
        ),
      };
    body = JSON.parse(text);
  } catch {
    return {
      response: NextResponse.json(
        { error: "طلب JSON غير صالح." },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return {
      response: NextResponse.json(
        { error: "يرجى مراجعة الحقول المدخلة." },
        { status: 400 },
      ),
    };
  return { data: parsed.data };
}

export function isAccountContext(
  value: AccountContext | NextResponse,
): value is AccountContext {
  return !(value instanceof NextResponse);
}
