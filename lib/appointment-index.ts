export type Appointment = Record<string, any>;
export function buildAppointmentIndexes(rows: Appointment[]) {
  const byPatient = new Map<string, Appointment[]>(),
    byDate = new Map<string, Appointment[]>(),
    bySpecialist = new Map<string, Appointment[]>(),
    byStatus = new Map<string, Appointment[]>();
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Gaza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  for (const row of rows)
    for (const [map, key] of [
      [byPatient, row.patient_id],
      [byDate, date.format(new Date(row.starts_at))],
      [bySpecialist, row.specialist_id],
      [byStatus, row.status],
    ] as const) {
      const bucket = map.get(key);
      if (bucket) bucket.push(row);
      else map.set(key, [row]);
    }
  return { byPatient, byDate, bySpecialist, byStatus };
}
