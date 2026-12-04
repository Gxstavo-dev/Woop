// Valores mensuales estimados por beneficio (comparador de ofertas).

import { getDb } from "./client";

export interface BenefitValue {
  benefit_id: string;
  monthly_value: number;
  currency: string;
}

export async function listBenefitValues(): Promise<BenefitValue[]> {
  const db = await getDb();
  return db.select<BenefitValue[]>(
    "SELECT benefit_id, monthly_value, currency FROM benefit_values",
  );
}

export async function upsertBenefitValue(
  benefitId: string,
  monthlyValue: number,
  currency: string,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO benefit_values (benefit_id, monthly_value, currency, updated_at)
     VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ','now'))
     ON CONFLICT(benefit_id) DO UPDATE SET
       monthly_value = excluded.monthly_value,
       currency = excluded.currency,
       updated_at = excluded.updated_at`,
    [benefitId, monthlyValue, currency || "USD"],
  );
}

export async function deleteBenefitValue(benefitId: string): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM benefit_values WHERE benefit_id = ?", [benefitId]);
}
