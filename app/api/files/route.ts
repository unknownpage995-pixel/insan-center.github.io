import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { staffSession } from "@/lib/staff-session";
import { requireMutationProtection } from "@/lib/request-protection";
import {
  MAX_FILE_BYTES,
  validateAttachment,
  limitedBody,
} from "@/lib/file-validation";
import { parsePage, pageRange } from "@/lib/pagination";
export async function GET(req: NextRequest) {
  const s = await staffSession();
  if (!s)
    return NextResponse.json({ error: "يلزم تسجيل الدخول." }, { status: 401 });
  const id = req.nextUrl.searchParams.get("patient_id");
  if (!z.uuid().safeParse(id).success)
    return NextResponse.json({ error: "معرّف غير صالح." }, { status: 400 });
  const { data, error, count } = await s.client
    .from("patient_files")
    .select("id,original_name,mime_type,size_bytes,created_at", {
      count: "exact",
    })
    .eq("patient_id", id)
    .eq("status", "ready")
    .order("created_at", { ascending: false })
    .order("id")
    .range(...pageRange(parsePage(req.nextUrl.searchParams.get("page")), 20));
  if (error)
    return NextResponse.json({ error: "تعذّر تحميل الملفات." }, { status: 503 });
  return NextResponse.json(
    { data, count },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: NextRequest) {
  const blocked = requireMutationProtection(req);
  if (blocked) return blocked;
  const s = await staffSession();
  if (!s)
    return NextResponse.json(
      { error: "يلزم حساب داخلي نشط." },
      { status: 401 },
    );
  let metadataId: string | undefined, path: string | undefined;
  try {
    const bytes = await limitedBody(req, MAX_FILE_BYTES + 65536);
    const form = await new Request(req.url, {
      method: "POST",
      headers: { "Content-Type": req.headers.get("content-type") || "" },
      body: bytes.buffer as ArrayBuffer,
    }).formData();
    const patientId = z.uuid().parse(form.get("patient_id")),
      file = form.get("file");
    if (!(file instanceof File)) throw new Error("اختاري ملفًا.");
    const { data: patient } = await s.client
      .from("patients")
      .select("id")
      .eq("id", patientId)
      .single();
    if (!patient) throw new Error("الملف غير متاح.");
    const content = new Uint8Array(await file.arrayBuffer());
    const ext = validateAttachment(content, file.type);
    path = patientId + "/" + crypto.randomUUID() + "." + ext;
    const name =
      file.name.replace(/[\u0000-\u001f\u007f/\\]/g, "_").slice(0, 180) ||
      "attachment." + ext;
    const { data: meta, error } = await s.client
      .from("patient_files")
      .insert({
        patient_id: patientId,
        object_path: path,
        original_name: name,
        mime_type: file.type,
        size_bytes: content.length,
        uploaded_by: s.user.id,
      })
      .select("id")
      .single();
    if (error) throw new Error("تعذّر تسجيل الملف.");
    metadataId = meta.id;
    const { error: uploadError } = await s.client.storage
      .from("idrak-files")
      .upload(path, content, { contentType: file.type, upsert: false });
    if (uploadError) throw new Error("تعذّر رفع الملف إلى التخزين الخاص.");
    const { data: ready, error: readyError } = await s.client
      .from("patient_files")
      .update({ status: "ready" })
      .eq("id", metadataId)
      .select("id")
      .single();
    if (readyError || !ready) throw new Error("تعذّر إكمال الرفع.");
    return NextResponse.json({ data: { id: metadataId } });
  } catch (e) {
    if (path) {
      const { error: cleanupError } = await s.client.storage
        .from("idrak-files")
        .remove([path]);
      if (!cleanupError && metadataId)
        await s.client
          .from("patient_files")
          .delete()
          .eq("id", metadataId)
          .eq("status", "pending");
    } else if (metadataId)
      await s.client
        .from("patient_files")
        .delete()
        .eq("id", metadataId)
        .eq("status", "pending");
    return NextResponse.json(
      {
        error:
          e instanceof z.ZodError
            ? "معرّف غير صالح."
            : e instanceof Error
              ? e.message
              : "تعذّر رفع الملف.",
      },
      { status: 400 },
    );
  }
}
