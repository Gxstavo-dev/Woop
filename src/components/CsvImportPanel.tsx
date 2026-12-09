import { useMemo, useRef, useState } from "react";
import { useT } from "../i18n/useT";
import { parseCsv } from "../lib/csv";
import {
  CSV_FIELDS,
  guessMapping,
  rowsToOpportunities,
  type ColumnMapping,
  type CsvField,
  type CsvRowResult,
} from "../lib/csvImport";
import { createOpportunity } from "../db/opportunities";
import { upsertFreelanceDetails } from "../db/freelance";
import { useOpportunitiesStore } from "../store/useOpportunities";
import StyledSelect from "./fields/StyledSelect";

const FIELD_LABELS = {
  type: "csvf.type",
  company_name: "csvf.company",
  source_url: "csvf.url",
  location: "csvf.location",
  salary_amount: "csvf.salary",
  salary_currency: "csvf.currency",
  salary_period: "csvf.period",
  status: "csvf.status",
  is_favorite: "csvf.favorite",
  applied_at: "csvf.applied",
  notes: "csvf.notes",
  client_name: "csvf.client",
  rate_type: "csvf.rateType",
  rate_amount: "csvf.rate",
  currency: "csvf.freelanceCurrency",
  estimated_hours: "csvf.hours",
  due_date: "csvf.due",
  payment_status: "csvf.payStatus",
} as const;

interface Props {
  onDone: () => void;
}

/** Importación CSV: mapeo de columnas → preview con errores → confirmar. */
export default function CsvImportPanel({ onDone }: Props) {
  const t = useT();
  const refresh = useOpportunitiesStore((s) => s.refresh);
  const fileRef = useRef<HTMLInputElement>(null);

  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [importing, setImporting] = useState(false);
  const [done, setDone] = useState<{ ok: number; failed: number } | null>(null);

  const results = useMemo(
    () => (rows.length ? rowsToOpportunities(rows, mapping) : []),
    [rows, mapping],
  );
  const validCount = results.filter((r) => r.input).length;
  const errorCount = results.length - validCount;
  const errorText = (r: CsvRowResult) =>
    r.error ? t(r.error.key, r.error.vars) : "";

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const grid = parseCsv(await file.text());
    if (grid.length < 2) return;
    setHeaders(grid[0]);
    setRows(grid.slice(1));
    setMapping(guessMapping(grid[0]));
    setDone(null);
  };

  const confirm = async () => {
    setImporting(true);
    let ok = 0;
    let failed = 0;
    for (const r of results) {
      if (!r.input) {
        failed++;
        continue;
      }
      try {
        const id = await createOpportunity(r.input);
        if (r.freelance) {
          await upsertFreelanceDetails(id, {
            ...r.freelance,
            currency: r.freelance.currency ?? "MXN",
          });
        }
        ok++;
      } catch {
        failed++;
      }
    }
    setImporting(false);
    setDone({ ok, failed });
    if (ok) await refresh();
  };

  const fieldOptions = [
    { value: "", label: t("csvf.ignore") },
    ...CSV_FIELDS.map((f) => ({ value: f, label: t(FIELD_LABELS[f]) })),
  ];

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-neutral-200 p-3">
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {!headers.length ? (
        <button
          onClick={() => fileRef.current?.click()}
          className="w-fit cursor-pointer rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] hover:bg-neutral-100"
        >
          {t("csvf.choose")}
        </button>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {headers.map((h, i) => (
              <label key={i} className="flex items-center gap-1 text-[12px] text-neutral-500">
                <span className="max-w-28 truncate">{h}</span>
                <StyledSelect
                  value={mapping[i] ?? ""}
                  onChange={(v) =>
                    setMapping((m) => ({ ...m, [i]: v as CsvField | "" }))
                  }
                  options={fieldOptions}
                  className="w-32"
                />
              </label>
            ))}
          </div>

          <p className="text-[12px] text-neutral-500">
            {t("csvf.summary", { valid: validCount, errors: errorCount })}
          </p>

          {errorCount > 0 && (
            <ul className="max-h-28 overflow-auto text-[12px] text-red-500">
              {results
                .filter((r) => r.error)
                .slice(0, 10)
                .map((r) => (
                  <li key={r.rowNumber}>
                    {t("csvf.rowError", { row: r.rowNumber, error: errorText(r) })}
                  </li>
                ))}
              {errorCount > 10 && <li>…</li>}
            </ul>
          )}

          <div className="flex max-h-40 overflow-auto rounded border border-neutral-100">
            <table className="w-full text-[12px]">
              <tbody>
                {results.slice(0, 8).map((r) => (
                  <tr key={r.rowNumber} className={r.error ? "text-red-400" : ""}>
                    <td className="px-2 py-1 text-neutral-400">{r.rowNumber}</td>
                    <td className="px-2 py-1">
                      {r.input?.company_name ?? errorText(r)}
                    </td>
                    <td className="px-2 py-1 text-neutral-500">
                      {r.input?.status ?? ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => void confirm()}
              disabled={importing || validCount === 0}
              className="cursor-pointer rounded-lg bg-neutral-900 px-3 py-1.5 text-[13px] text-white hover:bg-neutral-700 disabled:opacity-50"
            >
              {importing ? t("csvf.importing") : t("csvf.confirm", { count: validCount })}
            </button>
            <button
              onClick={() => {
                setHeaders([]);
                setRows([]);
                setDone(null);
              }}
              className="cursor-pointer rounded-lg px-3 py-1.5 text-[13px] text-neutral-600 hover:bg-neutral-100"
            >
              {t("common.cancel")}
            </button>
            {done && (
              <span className="text-[12px] text-neutral-600">
                {t("csvf.done", { ok: done.ok, failed: done.failed })}
              </span>
            )}
          </div>
        </>
      )}
      {done && headers.length > 0 && (
        <button
          onClick={onDone}
          className="w-fit cursor-pointer text-[12px] text-blue-600 hover:underline"
        >
          {t("common.close")}
        </button>
      )}
    </div>
  );
}
