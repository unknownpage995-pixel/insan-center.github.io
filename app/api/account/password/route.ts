import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  accountContext,
  isAccountContext,
  validatedBody,
} from "@/lib/account-api";
import { newPasswordSchema, passwordIsUsername } from "@/lib/account";
import { requireMutationProtection } from "@/lib/request-protection";

const schema = z
  .object({
    currentPassword: z.string().min(1).max(256),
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
  if (!account.profile.username)
    return NextResponse.json(
      { error: "لم يُجهّز اسم المستخدم لهذا الحساب." },
      { status: 409 },
    );
  if (!account.user.email)
    return NextResponse.json(
      { error: "تعذّر التحقق من بريد الحساب." },
      { status: 409 },
    );

  const parsed = await validatedBody(req, schema);
  if ("response" in parsed) return parsed.response;
  if (passwordIsUsername(parsed.data.newPassword, account.profile.username))
    return NextResponse.json(
      { error: "يجب ألا تطابق كلمة المرور اسم المستخدم." },
      { status: 400 },
    );

  const verified = await account.client.auth.signInWithPassword({
    email: account.user.email,
    password: parsed.data.currentPassword,
  });
  if (verified.error)
    return NextResponse.json(
      { error: "كلمة المرور الحالية غير صحيحة." },
      { status: 400 },
    );

  const updated = await account.client.auth.updateUser({
    password: parsed.data.newPassword,
  });
  if (updated.error)
    return NextResponse.json(
      { error: "تعذّر تحديث كلمة المرور. حاول مجددًا." },
      { status: 503 },
    );

  const signOut = await account.client.auth.signOut({ scope: "others" });
  if (signOut.error)
    return NextResponse.json(
      {
        error:
          "تم تحديث كلمة المرور، لكن تعذّر إنهاء الجلسات الأخرى. أعد المحاولة أو تواصل مع مسؤولة النظام.",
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
          "تم تحديث كلمة المرور، لكن تعذّر تسجيل اكتمال الإجراء. تواصل مع مسؤولة النظام.",
      },
      { status: 503 },
    );

  return NextResponse.json({ success: true });
}
