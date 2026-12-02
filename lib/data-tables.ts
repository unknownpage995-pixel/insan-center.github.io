/** Explicitly list real sort columns; working_hours has no created_at column. */
export const orderBy = {
  patients: 'created_at',
  specialists: 'created_at',
  services: 'created_at',
  appointments: 'created_at',
  appointment_history: 'created_at',
  working_hours: 'day_of_week',
  notifications: 'created_at',
  center_settings: 'created_at',
  payments: 'created_at',
  clinical_notes: 'created_at',
  profiles: 'created_at',
  audit_logs: 'created_at',
} satisfies Record<string, string>;
export type DataTable = keyof typeof orderBy;
