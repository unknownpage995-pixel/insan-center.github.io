"use client";

import { useRef, useState } from "react";
import { useWorkspaceContext } from "@/components/workspace-context";
import type { Row } from "@/components/workspace-shared";
import { csrfFetch } from "@/lib/client-request";
import { formatNumber } from "@/lib/format";
import { CheckSquare, LoaderCircle, Mail } from "lucide-react";

type PatientEmail = {
  id: string;
  full_name: string;
  guardian_name: string;
  guardian_email: string;
  communication_consent: boolean;
  active: boolean;
};

type BulkResult = {
  sent_ids: string[];
  failed_ids: string[];
};

function isPatientEmail(row: Row): row is Row & PatientEmail {
  return (
    typeof row.id === "string" &&
    typeof row.full_name === "string" &&
    typeof row.guardian_name === "string" &&
    typeof row.guardian_email === "string" &&
    row.guardian_email.length > 0 &&
    typeof row.active === "boolean" &&
    typeof row.communication_consent === "boolean"
  );
}

function isBulkResult(value: unknown): value is BulkResult {
  if (typeof value !== "object" || value === null) return false;
  if (!("sent_ids" in value) || !("failed_ids" in value)) return false;
  return (
    Array.isArray(value.sent_ids) &&
    value.sent_ids.every((id) => typeof id === "string") &&
    Array.isArray(value.failed_ids) &&
    value.failed_ids.every((id) => typeof id === "string")
  );
}

export default function EmailsPage() {
  const { data } = useWorkspaceContext();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const batchKeys = useRef(new Map<string, string>());

  const recipients = data("patients").filter(isPatientEmail);
  const eligibleIds = recipients
    .filter(
      (patient) =>
        patient.active &&
        patient.communication_consent &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patient.guardian_email),
    )
    .map((patient) => patient.id);
  const allSelected =
    eligibleIds.length > 0 &&
    eligibleIds.every((id) => selectedIds.has(id));

  function togglePatient(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelectedIds(
      allSelected ? new Set() : new Set(eligibleIds),
    );
  }

  async function sendBulkEmail(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || selectedIds.size === 0 || message.trim().length < 2) return;
    if (
      !window.confirm(
        `هل تريدين إرسال الرسالة إلى ${selectedIds.size} من أولياء الأمور؟`,
      )
    ) {
      return;
    }

    setBusy(true);
    setStatus("");
    const patientIds = Array.from(selectedIds);
    let sentCount = 0;
    try {
      for (let offset = 0; offset < patientIds.length; offset += 100) {
        const batchIds = patientIds.slice(offset, offset + 100);
        const batchKey = `${batchIds.join(",")}\u0000${message.trim()}`;
        let idempotencyKey = batchKeys.current.get(batchKey);
        if (!idempotencyKey) {
          idempotencyKey = crypto.randomUUID();
          batchKeys.current.set(batchKey, idempotencyKey);
        }

        const response = await csrfFetch("/api/emails/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            patient_ids: batchIds,
            message: message.trim(),
            idempotency_key: idempotencyKey,
          }),
        });
        const result: unknown = await response.json();
        if (!isBulkResult(result)) {
          const errorMessage =
            typeof result === "object" &&
            result !== null &&
            "error" in result &&
            typeof result.error === "string"
              ? result.error
              : "تعذّر تأكيد حالة الإرسال.";
          setStatus(errorMessage);
          return;
        }

        const sentIds = new Set(result.sent_ids);
        sentCount += sentIds.size;
        setSelectedIds((current) =>
          new Set(Array.from(current).filter((id) => !sentIds.has(id))),
        );
        setSelectedIds((current) => {
          const next = new Set(current);
          result.failed_ids.forEach((id) => next.add(id));
          return next;
        });
        batchKeys.current.delete(batchKey);
        setStatus(
          `تم الإرسال إلى ${formatNumber(sentCount)} من ${formatNumber(patientIds.length)}.`,
        );
      }

    } catch (error: unknown) {
      setStatus(
        error instanceof Error
          ? error.message
          : "تعذّر إرسال الرسالة. تحقق من الاتصال وحاول مجدداً.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel bulk-email-page">
      <div className="panel-title">
        <div>
          <h2>رسالة بريد إلكتروني جماعية</h2>
          <p>تُرسل الرسالة بشكل منفصل إلى كل ولي أمر محدد.</p>
        </div>
        <Mail size={22} />
      </div>
      <form className="bulk-email-form" onSubmit={sendBulkEmail}>
        <div className="bulk-email-list">
          <div className="bulk-email-list-heading">
            <strong>
              أولياء الأمور المسجلون بإيميل ({formatNumber(recipients.length)})
            </strong>
            <button
              type="button"
              className="secondary"
              aria-pressed={allSelected}
              onClick={toggleAll}
              disabled={eligibleIds.length === 0 || busy}
            >
              <CheckSquare size={17} />
              {allSelected ? "إلغاء تحديد الكل" : "تحديد الكل"}
            </button>
          </div>
          {recipients.length ? (
            <div className="bulk-email-recipients">
              {recipients.map((patient) => {
                const emailValid =
                  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patient.guardian_email);
                const eligible =
                  patient.active &&
                  patient.communication_consent &&
                  emailValid;
                return (
                  <label
                    className="bulk-email-recipient"
                    key={patient.id}
                    aria-disabled={!eligible}
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.has(patient.id)}
                      disabled={!eligible || busy}
                      onChange={() => togglePatient(patient.id)}
                    />
                    <span>
                      <strong>{patient.full_name}</strong>
                      <small>{patient.guardian_name}</small>
                    </span>
                    <span className="bulk-email-address" dir="ltr">
                      {patient.guardian_email}
                    </span>
                    {!eligible && (
                      <small className="bulk-email-ineligible">
                        {!patient.active
                          ? "ملف مؤرشف"
                          : !emailValid
                            ? "إيميل غير صالح"
                            : "لا توجد موافقة تواصل مسجلة"}
                      </small>
                    )}
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="empty-note">لا توجد ملفات تحتوي على إيميل مسجل.</p>
          )}
        </div>
        <label className="bulk-email-message">
          نص الرسالة
          <textarea
            required
            minLength={2}
            maxLength={2000}
            rows={7}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="اكتبي نص الرسالة هنا..."
          />
        </label>
        <div className="bulk-email-actions">
          <span>{selectedIds.size} مستلم محدد</span>
          <button
            className="primary"
            type="submit"
            disabled={
              busy ||
              selectedIds.size === 0 ||
              message.trim().length < 2
            }
            aria-busy={busy}
          >
            {busy ? (
              <>
                <LoaderCircle size={17} className="spinner" />
                جارٍ الإرسال…
              </>
            ) : (
              "إرسال للجميع"
            )}
          </button>
        </div>
        {status && (
          <p role="status" aria-live="polite">
            {status}
          </p>
        )}
      </form>
    </section>
  );
}
