import type { SalaryPeriod } from "../db/types";

/** Campos que un importador puede rellenar (solo los vacíos se aplican). */
export interface ImportedOffer {
  title?: string;
  company?: string;
  url?: string;
  location?: string;
  salary_amount?: number | null;
  salary_period?: SalaryPeriod;
  description?: string;
  requirements?: string[];
}

/** Importador por dominio: devuelve una extracción en "mejor esfuerzo". */
export interface OfferImporter {
  /** Devuelve true si esta URL pertenece al dominio del importador. */
  matches(url: string): boolean;
  extract(html: string, url: string): ImportedOffer;
}
