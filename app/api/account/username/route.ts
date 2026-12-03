import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  accountContext,
  isAccountContext,
  validatedBody,
} from "@/lib/account-api";
import { internalEmail, usernameSchema } from "@/lib/account";
import { requireMutationProtection } from "@/lib/request-protection";

const schema = z
  .object({
    username: usernameSchema,
    currentPassword: z.string().min(1).max(256),
  })
  .strict();

export async function POST(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;

  const account = await accountContext();
  if (!isAccountContext(account)) return account;
  if (account.profile.must_change_password)
    return NextResponse.json(
      { error: "غيّر كلمة المرور أولاً." },
      { status: 403 },
    );
  if (!account.profile.username)
    return NextResponse.json(
      { error: "لم يُجهّز اسم المستخدم لهذا الحساب." },
      { status: 409 },
    );

  const parsed = await validatedBody(req, schema);
  if ("response" in parsed) return parsed.response;
  const { username, currentPassword } = parsed.data;
  if (username === account.profile.username)
    return NextResponse.json(
      { error: "أدخل اسم مستخدم جديدًا." },
      { status: 400 },
    );

  const verified = await account.client.auth.signInWithPassword({
    email: internalEmail(account.profile.username),
    password: currentPassword,
  });
  if (verified.error)
    return NextResponse.json(
      { error: "كلمة المرور الحالية غير صحيحة." },
      { status: 400 },
    );

  const availability = await account.client.rpc("is_username_available", {
    p_username: username,
  });
  if (availability.error)
    return NextResponse.json(
      { error: "تعذّر التحقق من توفر اسم المستخدم." },
      { status: 503 },
    );
  if (availability.data !== true)
    return NextResponse.json(
      { error: "اسم المستخدم غير متاح." },
      { status: 409 },
    );

  const oldEmail = internalEmail(account.profile.username);
  const newEmail = internalEmail(username);
  const authUpdate = await account.client.auth.updateUser({ email: newEmail });
  if (authUpdate.error)
    return NextResponse.json(
      {
        error:
          "تعذّر تحديث البريد الداخلي. تحقّق من إعداد تأكيد تغيير البريد في Supabase.",
      },
      { status: 409 },
    );

  if (authUpdate.data.user.email !== newEmail)
    return NextResponse.json(
      {
        error:
          "إعداد Supabase يتطلب تأكيد البريد. أوقف تأكيد البريد قبل إعادة المحاولة.",
      },
      { status: 409 },
    );

  const { error: usernameError } = await account.client.rpc(
    "change_own_username",
    { p_username: username },
  );
  if (usernameError) {
    const rollback = await account.client.auth.updateUser({ email: oldEmail });
    return NextResponse.json(
      {
        error: rollback.error
          ? "تعذّر حفظ اسم المستخدم وتعذّر التراجع عن تحديث البريد. تواصل مع مسؤولة النظام فورًا."
          : "تعذّر حفظ اسم المستخدم؛ أُعيد البريد الداخلي إلى قيمته السابقة.",
      },
      { status: 503 },
    );
  }

  return NextResponse.json({ success: true, username });
}
