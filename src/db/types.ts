import type { OpportunityStatus } from "../domain/status";

export type { OpportunityStatus };

export type OpportunityType = "job" | "freelance";
export type SalaryPeriod =
  | "hourly"
  | "daily"
  | "weekly"
  | "biweekly"
  | "monthly"
  | "project";

export interface Opportunity {
  id: string;
  type: OpportunityType;
  company_name: string;
  source_url: string | null;
  location: string | null;
  salary_amount: number | null;
  salary_currency: string;
  salary_period: SalaryPeriod;
  status: OpportunityStatus;
  /** Última vez que cambió `status` (ISO). Null en filas muy antiguas. */
  status_changed_at: string | null;
  /** 0/1 — SQLite INTEGER. */
  is_favorite: number;
  /** Posponer el aviso de seguimiento hasta esta fecha (ISO). */
  follow_up_snoozed_until: string | null;
  applied_at: string;
  notes: string | null;
  /** Papelera: ISO del borrado suave; null = activa. */
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Benefit {
  id: string;
  name: string;
}

export interface Requirement {
  id: string;
  opportunity_id: string;
  position: number;
  text: string;
}

export interface AppEvent {
  id: string;
  opportunity_id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  created_at: string;
  /** Papelera: ISO del borrado suave; null = activo. */
  deleted_at: string | null;
  /** Subconjunto RRULE: "FREQ=WEEKLY;INTERVAL=1;UNTIL=...". Null = no recurrente. */
  recurrence_rule: string | null;
  /** ISO separados por coma: ocurrencias excluidas de la serie. */
  recurrence_exdates: string | null;
  /** Reservado: id de la serie padre si esta fila fuera una excepción. */
  recurrence_parent_id: string | null;
}

/** Ocurrencia expandida de un evento (puede ser virtual si es recurrente). */
export interface EventOccurrence extends AppEvent {
  /** Instante real de esta ocurrencia (para exdates/notificaciones). */
  occurrence_start: string;
  is_recurrence: boolean;
  /** Id sintético "<eventId>@<occurrenceISO>" para claves de UI. */
  occurrence_id: string;
  /** DTSTART original de la serie (para editar "toda la serie" sin desplazarla). */
  series_starts_at: string;
}

export interface EventWithOpportunity extends AppEvent {
  company_name: string;
  status: OpportunityStatus;
}

export type ThemePreference = "light" | "dark" | "system";

export interface Settings {
  currency: string;
  theme: ThemePreference;
  salaryPeriod: SalaryPeriod;
  firstDayOfWeek: "0" | "1";
  dateFormat: "long" | "short";
  locale: string;
  reminderMinutes: "0" | "10" | "30" | "60";
  userName: string;
  avatar: string;
  showEventTime: boolean;
  accentColor: string;
  colorTheme: string;
  disabledPlugins: string;
  /** Avisos de seguimiento automático. */
  followUpEnabled: boolean;
  followUpDays: string;
  /** CSV de OpportunityStatus. */
  followUpStatuses: string;
  /** JSON array de plantillas con variables {{empresa}} {{puesto}} {{dias}} {{nombre}}. */
  followUpTemplates: string;
  /** Cerrar ventana la oculta a la bandeja. */
  closeToTray: boolean;
  /** Atajo global para captura rápida (formato Tauri, p.ej. "Ctrl+Shift+W"). */
  quickCaptureShortcut: string;
  /** Meta semanal de postulaciones (string numérico, default "5"). */
  weeklyGoal: string;
  /** Aviso nativo los viernes si la meta semanal no se cumple. */
  weeklyGoalNotify: boolean;
  /** Carpeta para respaldo automático y woop-eventos.ics (vacío = off). */
  backupDir: string;
  /** Frecuencia del respaldo automático. */
  backupFrequency: "off" | "onclose" | "daily" | "weekly";
  /** Cuántos respaldos conservar (rotación). */
  backupKeep: string;
  /** Cifrar los respaldos manuales con contraseña (WebCrypto AES-GCM). */
  backupEncrypt: boolean;
  /** ISO del último respaldo automático exitoso. */
  lastBackupAt: string;
  /** Días que un elemento permanece en la papelera antes del borrado definitivo. */
  trashDays: string;
  /** Comprobar actualizaciones al iniciar (única conexión de red automática). */
  autoUpdate: boolean;
}

export interface OpportunityFull extends Opportunity {
  benefits: Benefit[];
  requirements: Requirement[];
  tags: Tag[];
}

export type ActivityKind =
  | "note"
  | "call"
  | "email"
  | "interview"
  | "status_change"
  | "other";

export interface ActivityEntry {
  id: string;
  opportunity_id: string;
  kind: ActivityKind;
  body: string;
  /** JSON libre; en status_change guarda {from, to}. */
  meta: string | null;
  occurred_at: string;
  created_at: string;
}

export interface Contact {
  id: string;
  opportunity_id: string;
  name: string;
  role: string | null;
  email: string | null;
  phone: string | null;
  linkedin_url: string | null;
  notes: string | null;
}

export type AttachmentKind = "cv" | "cover_letter" | "other";

export interface Attachment {
  id: string;
  opportunity_id: string;
  kind: AttachmentKind;
  label: string | null;
  /** Ruta relativa a <appData>, p.ej. "attachments/<oppId>/<uuid>.pdf". */
  file_path: string;
  original_name: string;
  size_bytes: number;
  created_at: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string | null;
}

export interface TagWithCount extends Tag {
  count: number;
}

export interface OpportunityInput {
  type: OpportunityType;
  company_name: string;
  source_url?: string | null;
  location?: string | null;
  salary_amount?: number | null;
  salary_currency?: string;
  salary_period?: SalaryPeriod;
  status?: OpportunityStatus;
  is_favorite?: boolean;
  applied_at?: string;
  notes?: string | null;
  benefits?: string[];
  requirements?: string[];
}

export interface OpportunityUpdate extends Partial<OpportunityInput> {
  id: string;
}

export interface EventInput {
  opportunity_id: string;
  title: string;
  starts_at: string;
  ends_at?: string | null;
  location?: string | null;
  /** Regla RRULE serializada; null/vacío = evento simple. */
  recurrence_rule?: string | null;
}

/** Edición de una serie: qué ocurrencia concreta excepcionar. */
export interface EventSeriesEdit {
  /** ISO de la ocurrencia afectada (para exdate al borrar/editar "solo esta"). */
  occurrence_start: string;
  /** Datos del evento simple que sustituye a la ocurrencia (edición). */
  replacement?: Omit<EventInput, "opportunity_id">;
}

export interface ActivityDay {
  day: number;
  count: number;
}

export type FreelanceRateType = "hourly" | "fixed";
export type PaymentStatus = "unpaid" | "invoiced" | "partial" | "paid";

export interface FreelanceDetails {
  opportunity_id: string;
  client_name: string | null;
  rate_type: FreelanceRateType | null;
  rate_amount: number | null;
  currency: string;
  estimated_hours: number | null;
  due_date: string | null;
  payment_status: PaymentStatus;
  /** Derivado de la suma de `payments` (misma moneda). */
  paid_amount: number;
  invoiced_at: string | null;
  paid_at: string | null;
  payment_notes: string | null;
}

export interface Payment {
  id: string;
  opportunity_id: string;
  amount: number;
  currency: string;
  paid_at: string;
  note: string | null;
}

export interface FreelanceInput {
  client_name?: string | null;
  rate_type?: FreelanceRateType | null;
  rate_amount?: number | null;
  currency?: string;
  estimated_hours?: number | null;
  due_date?: string | null;
  payment_status?: PaymentStatus;
  invoiced_at?: string | null;
  paid_at?: string | null;
  payment_notes?: string | null;
}

/** Oferta freelance con sus detalles de cobro (para la vista Cobros). */
export interface FreelanceJob extends FreelanceDetails {
  company_name: string;
  source_url: string | null;
  location: string | null;
  status: OpportunityStatus;
}

/** Helpers derivados del freelance. */
export function freelanceTotal(d: FreelanceDetails): number | null {
  if (d.rate_amount == null) return null;
  if (d.rate_type === "hourly") {
    return d.estimated_hours == null ? null : d.rate_amount * d.estimated_hours;
  }
  return d.rate_amount; // fixed
}

export function freelanceOutstanding(d: FreelanceDetails): number | null {
  const total = freelanceTotal(d);
  if (total == null) return null;
  return Math.max(0, total - d.paid_amount);
}
