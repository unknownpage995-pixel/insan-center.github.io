/** Server-side email gateway. Never import this module into client components. */
export async function sendReminderEmail(
  to: string,
  subject: string,
  text: string,
  key: string,
) {
  const apiKey = process.env.RESEND_API_KEY,
    from = process.env.RESEND_FROM;
  if (!apiKey || !from) throw new Error("EMAIL_NOT_CONFIGURED");
  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
    signal: AbortSignal.timeout(15000),
  });
}

export async function sendBulkEmails(
  messages: Array<{ to: string; subject: string; text: string }>,
  key: string,
) {
  const apiKey = process.env.RESEND_API_KEY,
    from = process.env.RESEND_FROM;
  if (!apiKey || !from) throw new Error("EMAIL_NOT_CONFIGURED");
  if (messages.length < 1 || messages.length > 100)
    throw new Error("EMAIL_BATCH_SIZE_INVALID");
  return fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify(
      messages.map(({ to, subject, text }) => ({
        from,
        to: [to],
        subject,
        text,
      })),
    ),
    signal: AbortSignal.timeout(15000),
  });
}
