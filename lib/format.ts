const locale = "ar-u-nu-latn";

function validDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatNumber(value: number | string) {
  const number = Number(value);
  return Number.isFinite(number)
    ? new Intl.NumberFormat(locale).format(number)
    : "—";
}

export function formatMoney(value: number | string, currency: string) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(number);
}

export function formatDateKey(value: Date | string) {
  const date = validDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Gaza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function formatDate(value: Date | string) {
  const date = validDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Gaza",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatTime(value: Date | string) {
  const date = validDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Gaza",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateTime(value: Date | string) {
  const date = validDate(value);
  if (!date) return "—";
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Gaza",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatLocalDateTimeHint(value: Date | string) {
  const date = validDate(value);
  if (!date) return "—";
  const formattedDate = new Intl.DateTimeFormat(locale, {
    calendar: "gregory",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
  const formattedTime = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return `${formattedDate} · ${formattedTime}`;
}
