"use client";
import { useEffect, useState, useRef } from "react";
import { csrfFetch } from "@/lib/client-request";
export default function PatientFiles({
  patientId,
  setup = false,
}: {
  patientId: string;
  setup?: boolean;
}) {
  const [rows, setRows] = useState<Record<string, any>[]>([]),
    [page, setPage] = useState(1),
    [count, setCount] = useState(0),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [revision, setRevision] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const abort = new AbortController();
    if (setup) return;
    setError("");
    fetch(`/api/files?patient_id=${patientId}&page=${page}`, {
      cache: "no-store",
      signal: abort.signal,
    })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw new Error(b.error);
        setRows(b.data);
        setCount(b.count || 0);
      })
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message || "تعذّر تحميل الملفات.");
      });
    return () => abort.abort();
  }, [patientId, page, setup, revision]);
  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const file = input.current?.files?.[0];
    if (!file || busy) return;
    if (file.size > 3 * 1024 * 1024) {
      setError("الحد الأقصى 3MB.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("patient_id", patientId);
      body.set("file", file);
      const r = await csrfFetch("/api/files", { method: "POST", body });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error);
      setPage(1);
      setRevision((v) => v + 1);
      if (input.current) input.current.value = "";
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذّر الرفع.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel profile-panel">
      <h2>مرفقات المستفيد الخاصة</h2>
      <p>
        PDF أو صور PNG/JPEG/WebP حتى 3MB. لا توجد روابط عامة؛ التنزيل يتطلب جلسة
        داخلية نشطة.
      </p>
      <form onSubmit={upload} aria-busy={busy} className="heading-actions">
        <label>
          اختيار مرفق
          <input
            ref={input}
            type="file"
            accept="application/pdf,image/png,image/jpeg,image/webp"
            required
            disabled={setup || busy}
          />
        </label>
        <button className="primary" disabled={setup || busy} aria-busy={busy}>
          {busy ? "جارٍ الرفع…" : "رفع الملف"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul className="file-list">
        {rows.map((f) => (
          <li key={f.id}>
            <a href={"/api/files/" + f.id}>{f.original_name}</a>
            <span>{Math.ceil(f.size_bytes / 1024)} KB</span>
          </li>
        ))}
      </ul>
      {!rows.length && <p>لا توجد مرفقات في هذه الصفحة.</p>}
      <div className="heading-actions">
        <button
          disabled={busy || page === 1}
          onClick={() => setPage((p) => p - 1)}
        >
          السابق
        </button>
        <span>صفحة {page}</span>
        <button
          disabled={busy || page * 20 >= count}
          onClick={() => setPage((p) => p + 1)}
        >
          التالي
        </button>
      </div>
    </section>
  );
}
