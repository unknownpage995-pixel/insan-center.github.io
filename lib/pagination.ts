export function currentMonth() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Gaza",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
}
export function parseMonth(value: unknown) {
  return typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value) &&
    Number(value.slice(0, 4)) >= 2000 &&
    Number(value.slice(0, 4)) <= 2100
    ? value
    : currentMonth();
}
export function parsePage(value: unknown) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= 1 && n <= 100000 ? n : 1;
}
function gazaMidnight(year: number, month: number) {
  const target = Date.UTC(year, month, 1);
  let result = target;
  const format = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Gaza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(
      format.formatToParts(new Date(result)).map((p) => [p.type, p.value]),
    );
    const local = Date.UTC(
      +p.year,
      +p.month - 1,
      +p.day,
      +p.hour,
      +p.minute,
      +p.second,
    );
    result += target - local;
  }
  return new Date(result).toISOString();
}
export function monthBounds(month: string) {
  const [y, m] = parseMonth(month).split("-").map(Number);
  return { start: gazaMidnight(y, m - 1), end: gazaMidnight(y, m) };
}
export function pageRange(page: number, size = 50): [number, number] {
  return [(page - 1) * size, page * size - 1];
}
