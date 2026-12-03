const locale = "ar-u-nu-latn";

export function formatNumber(value: number | string) {
  return new Intl.NumberFormat(locale).format(Number(value));
}

export function formatMoney(value: number | string, currency: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export function formatDateKey(value: Date | string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Gaza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Gaza",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export function formatTime(value: Date | string) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Gaza",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatDateTime(value: Date | string) {
  return new Intl.DateTimeFormat(locale, {
    timeZone: "Asia/Gaza",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
