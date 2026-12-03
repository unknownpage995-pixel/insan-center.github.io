import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  accountContext,
  isAccountContext,
  validatedBody,
} from "@/lib/account-api";
import { newPasswordSchema, passwordIsUsername } from "@/lib/account";
import { requireMutationProtection } from "@/lib/request-protection";
import {
  isValidRecoveryCookie,
  RECOVERY_COOKIE_NAME,
} from "@/lib/password-recovery";

const schema = z
  .object({
    newPassword: newPasswordSchema,
    confirmPassword: z.string().min(1).max(128),
  })
  .strict()
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
  });

export async function POST(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;

  const account = await accountContext();
  if (!isAccountContext(account)) return account;
  if (
    !isValidRecoveryCookie(
      req.cookies.get(RECOVERY_COOKIE_NAME)?.value,
      account.user.id,
    )
  )
    return NextResponse.json(
      { error: "انتهت صلاحية رابط الاستعادة. اطلبي رابطًا جديدًا." },
      { status: 401 },
    );

  const parsed = await validatedBody(req, schema);
  if ("response" in parsed) return parsed.response;
  if (
    !account.profile.username ||
    passwordIsUsername(parsed.data.newPassword, account.profile.username)
  )
    return NextResponse.json(
      { error: "اختاري كلمة مرور لا تطابق اسم المستخدم." },
      { status: 400 },
    );

  const updated = await account.client.auth.updateUser({
    password: parsed.data.newPassword,
  });
  if (updated.error)
    return NextResponse.json(
      { error: "تعذّر تحديث كلمة المرور. اطلبي رابطًا جديدًا." },
      { status: 503 },
    );

  const signOut = await account.client.auth.signOut({ scope: "others" });
  if (signOut.error)
    return NextResponse.json(
      {
        error:
          "تم تحديث كلمة المرور، لكن تعذّر إنهاء الجلسات الأخرى. تواصلي مع مسؤولة النظام.",
      },
      { status: 503 },
    );

  const { error: auditError } = await account.client.rpc(
    "mark_own_password_changed",
  );
  if (auditError)
    return NextResponse.json(
      {
        error:
          "تم تحديث كلمة المرور، لكن تعذّر تسجيل اكتمال الإجراء. تواصلي مع مسؤولة النظام.",
      },
      { status: 503 },
    );

  const response = NextResponse.json({ success: true });
  response.cookies.set(RECOVERY_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
