"use client";
import { useState } from "react";
import { useWorkspaceContext } from "./workspace-context";
import {
  DEFAULT_REMINDER,
  reminderValues,
  renderTemplate,
  whatsappLink,
} from "@/lib/messages";
import { CENTER } from "@/lib/center-profile";
import { csrfFetch } from "@/lib/client-request";
import { dateLabel, time, type Row } from "@/components/workspace-shared";
import { LoaderCircle } from "lucide-react";
import FocusDialog from "./modals/focus-dialog";

type AppointmentMessageRecord = {
  id: string;
  patient_id: string;
  service_id: string;
  starts_at: string;
  status: string;
};

type PatientMessageRecord = {
  full_name: string;
  guardian_name?: string | null;
  phone: string;
  guardian_email?: string | null;
  communication_consent?: boolean;
};

function isAppointmentMessageRecord(
  value: Record<string, unknown>,
): value is AppointmentMessageRecord {
  return (
    typeof value.id === "string" &&
    typeof value.patient_id === "string" &&
    typeof value.service_id === "string" &&
    typeof value.starts_at === "string" &&
    typeof value.status === "string"
  );
}

function isPatientMessageRecord(
  value: Row | undefined,
): value is Row & PatientMessageRecord {
  return (
    !!value &&
    typeof value.full_name === "string" &&
    typeof value.phone === "string"
  );
}

export default function AppointmentMessages({
  appointment,
}: {
  appointment: Record<string, unknown>;
}) {
  const { find, data, setup } = useWorkspaceContext();
  const [opened, setOpened] = useState(false),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(""),
    [key] = useState(() => crypto.randomUUID()),
    [attempted, setAttempted] = useState(false);
  if (!isAppointmentMessageRecord(appointment)) return null;
  const patient = find("patients", appointment.patient_id);
  if (!isPatientMessageRecord(patient)) return null;
  const template = data("message_templates")[0],
    center = data("center_settings")[0] || CENTER;
  const text = renderTemplate(
    template?.body || DEFAULT_REMINDER,
    reminderValues(patient, appointment, center),
  );
  let wa = "";
  let waError = "";
  try {
    const service = find("services", appointment.service_id);
    const whatsappText = [
      `السلام عليكم ${patient.guardian_name || "ولي الأمر"}،`,
      `نذكّركم بموعد ${patient.full_name} لدى ${center.name}.`,
      `التاريخ: ${dateLabel(appointment.starts_at)}`,
      `الوقت: ${time(appointment.starts_at)}`,
      service?.name ? `الخدمة: ${service.name}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    wa = whatsappLink(patient.phone, whatsappText);
  } catch (error: unknown) {
    waError =
      error instanceof Error ? error.message : "راجع رقم هاتف ولي الأمر.";
  }
  const allowed =
    patient.communication_consent &&
    !["cancelled", "rescheduled"].includes(appointment.status);
  async function send() {
    if (busy || attempted) return;
    setBusy(true);
    setAttempted(true);
    try {
      const r = await csrfFetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          appointment_id: appointment.id,
          idempotency_key: key,
        }),
      });
      const body = await r.json();
      setStatus(
        r.ok
          ? "تم قبول الرسالة لدى مزود الإيميل."
          : body.error || "تعذّر الإرسال.",
      );
    } catch {
      setStatus("لم تتأكد حالة الإرسال. راجعي المزود قبل التكرار.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className="link"
        disabled={setup}
        onClick={() => {
          setOpened(true);
          setStatus("");
        }}
      >
        تذكير الموعد
      </button>
      {opened && (
        <FocusDialog
          busy={busy}
          onClose={() => setOpened(false)}
          labelledBy="message-title"
        >
          <div className="profile-panel">
            <h2 id="message-title">معاينة تذكير الموعد</h2>
            <p className="form-note">
              إرسال يدوي لولي الأمر بعد مراجعة الرقم والموافقة؛ لا تُضاف تفاصيل
              علاجية. فتح WhatsApp لا يعني أن الرسالة أُرسلت.
            </p>
            <p style={{ whiteSpace: "pre-wrap" }}>{text}</p>
            <p>
              الهاتف: <b dir="ltr">{patient.phone}</b> · الإيميل:{" "}
              <b dir="ltr">{patient.guardian_email || "غير مسجل"}</b>
            </p>
            {!allowed && (
              <p role="alert">
                يلزم تسجيل موافقة التواصل في ملف المستفيد وموعد غير ملغى.
              </p>
            )}
            <div className="heading-actions">
              {allowed && wa ? (
                <a
                  className="primary"
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  فتح WhatsApp للإرسال
                </a>
              ) : (
                <button disabled>
                  {waError || "WhatsApp غير متاح"}
                </button>
              )}
              <button
                className="secondary"
                disabled={
                  !allowed || !patient.guardian_email || busy || attempted
                }
                aria-busy={busy}
                onClick={send}
              >
                {busy ? (
                  <>
                    <LoaderCircle size={16} className="spinner" />
                    جارٍ الإرسال…
                  </>
                ) : (
                  "إرسال الإيميل بعد المراجعة"
                )}
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => setOpened(false)}
              >
                إغلاق
              </button>
            </div>
            {status && (
              <p role="status" aria-live="polite">
                {status}
              </p>
            )}
          </div>
        </FocusDialog>
      )}
    </>
  );
}
