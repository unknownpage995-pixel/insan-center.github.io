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
