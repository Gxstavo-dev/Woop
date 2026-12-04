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
  applied_at: string;
  notes: string | null;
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
}

export interface ActivityDay {
  day: number;
  count: number;
}
