import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { staffSession } from "@/lib/staff-session";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const s = await staffSession();
  if (!s)
    return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return NextResponse.json({ error: "معرّف غير صالح." }, { status: 400 });
  const { data: f } = await s.client
    .from("patient_files")
    .select("object_path,original_name,mime_type")
    .eq("id", id)
    .eq("status", "ready")
    .single();
  if (!f)
    return NextResponse.json({ error: "الملف غير متاح." }, { status: 404 });
  const { data, error } = await s.client.storage
    .from("idrak-files")
    .download(f.object_path);
  if (error || !data)
    return NextResponse.json({ error: "تعذّر تنزيل الملف." }, { status: 503 });
  return new Response(data, {
    headers: {
      "Content-Type": f.mime_type,
      "Content-Disposition":
        "attachment; filename=attachment; filename*=UTF-8''" +
        encodeURIComponent(f.original_name),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
