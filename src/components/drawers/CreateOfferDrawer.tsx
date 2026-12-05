import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  Briefcase,
  CircleDollarSign,
  Link,
  MapPin,
  Sparkles,
  X,
} from "lucide-react";
import Drawer from "../drawer/Drawer";
import InlineField from "../fields/InlineField";
import StyledSelect from "../fields/StyledSelect";
import SuggestInput from "../fields/SuggestInput";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useSettingsStore } from "../../store/useSettings";
import { useT } from "../../i18n/useT";
import {
  offerTemplates,
  snippetSuggestions,
  usePlugins,
} from "../../plugins";
import {
  getFreelanceDetails,
  getOpportunityById,
  listBenefits,
  upsertFreelanceDetails,
  type Benefit,
  type FreelanceDetails,
  type FreelanceRateType,
  type OpportunityFull,
  type OpportunityType,
  type PaymentStatus,
  type SalaryPeriod,
} from "../../db";
import { importFromLink } from "../../lib/urlFetch";

const PERIODS: SalaryPeriod[] = [
  "hourly",
  "daily",
  "weekly",
  "biweekly",
  "monthly",
  "project",
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  "unpaid",
  "invoiced",
  "partial",
  "paid",
];

/** Total estimado del freelance en el formulario (rate × hours o fijo). */
function freelanceTotalPreview(f: FreelanceForm): number | null {
  const rate = Number(f.rate_amount);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  if (f.rate_type === "hourly") {
    const h = Number(f.estimated_hours);
    return Number.isFinite(h) && h > 0 ? rate * h : null;
  }
  if (f.rate_type === "fixed") return rate;
  return null;
}

const isValidUrl = (v: string) => {
  if (!v.trim()) return true;
  try {
    new URL(v.trim());
    return true;
  } catch {
    return false;
  }
};

interface FreelanceForm {
  client_name: string;
  rate_type: FreelanceRateType | "";
  rate_amount: string;
  currency: string;
  estimated_hours: string;
  due_date: string;
  payment_status: PaymentStatus;
  payment_notes: string;
}

const EMPTY_FREELANCE: FreelanceForm = {
  client_name: "",
  rate_type: "",
  rate_amount: "",
  currency: "MXN",
  estimated_hours: "",
  due_date: "",
  payment_status: "unpaid",
  payment_notes: "",
};

interface FormState {
  type: OpportunityType;
  company_name: string;
  source_url: string;
  location: string;
  salary_amount: string;
  salary_period: SalaryPeriod;
  benefits: string[];
  requirements: string[];
  freelance: FreelanceForm;
}

const EMPTY: FormState = {
  type: "job",
  company_name: "",
  source_url: "",
  location: "",
  salary_amount: "",
  salary_period: "weekly",
  benefits: [],
  requirements: [],
  freelance: EMPTY_FREELANCE,
};

function fromFreelance(d: FreelanceDetails | null): FreelanceForm {
  if (!d) return EMPTY_FREELANCE;
  return {
    client_name: d.client_name ?? "",
    rate_type: d.rate_type ?? "",
    rate_amount: d.rate_amount?.toString() ?? "",
    currency: d.currency || "MXN",
    estimated_hours: d.estimated_hours?.toString() ?? "",
    due_date: d.due_date?.slice(0, 10) ?? "",
    payment_status: d.payment_status,
    payment_notes: d.payment_notes ?? "",
  };
}

function fromOpportunity(opp: OpportunityFull, fl?: FreelanceDetails | null): FormState {
  return {
    type: opp.type,
    company_name: opp.company_name,
    source_url: opp.source_url ?? "",
    location: opp.location ?? "",
    salary_amount: opp.salary_amount?.toString() ?? "",
    salary_period: opp.salary_period,
    benefits: opp.benefits.map((b) => b.name),
    requirements: opp.requirements.map((r) => r.text),
    freelance: fromFreelance(fl ?? null),
  };
}

export default function CreateOfferDrawer() {
  const t = useT();
  const { view, selectedOpportunityId, createPrefill, close } = useDrawerStore();
  const open = view === "create";
  const editingId = selectedOpportunityId;
  const { create, update } = useOpportunitiesStore();
  const settings = useSettingsStore((s) => s.settings);
  const pluginEntries = usePlugins((s) => s.entries);
  const disabledPlugins = useSettingsStore((s) => s.settings?.disabledPlugins);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [benefitInput, setBenefitInput] = useState("");
  const [reqInput, setReqInput] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [catalog, setCatalog] = useState<Benefit[]>([]);
  const [importing, setImporting] = useState(false);
  const [importMsg, setImportMsg] = useState<"" | "ok" | "fail" | "partial">("");

  useEffect(() => {
    if (!open) return;
    listBenefits().then(setCatalog);
    if (editingId) {
      getOpportunityById(editingId).then((opp) => {
        if (opp) {
          void getFreelanceDetails(editingId).then((fl) => {
            setForm(fromOpportunity(opp, fl));
            setErrors({});
          });
        }
      });
    } else {
      setForm({
        ...EMPTY,
        company_name: createPrefill?.company_name ?? "",
        source_url: createPrefill?.source_url ?? "",
        location: createPrefill?.location ?? "",
        salary_period: (settings?.salaryPeriod as SalaryPeriod) ?? "weekly",
      });
      setErrors({});
      setImportMsg("");
    }
  }, [open, editingId, settings?.salaryPeriod, createPrefill]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const addBenefit = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setForm((f) =>
      f.benefits.some((b) => b.toLowerCase() === trimmed.toLowerCase())
        ? f
        : { ...f, benefits: [...f.benefits, trimmed] },
    );
    setBenefitInput("");
  };

  const addRequirement = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setForm((f) => ({ ...f, requirements: [...f.requirements, trimmed] }));
    setReqInput("");
  };

  const snippets = useMemo(
    () => snippetSuggestions(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );

  const templates = useMemo(
    () => offerTemplates(pluginEntries, disabledPlugins),
    [pluginEntries, disabledPlugins],
  );

  const applyTemplate = (name: string) => {
    const tp = templates.find((x) => x.name === name);
    setTemplateId("");
    if (!tp) return;
    setForm((f) => ({
      ...f,
      type: tp.type === "freelance" ? "freelance" : tp.type === "job" ? "job" : f.type,
      company_name: tp.company_name ?? f.company_name,
      source_url: tp.source_url ?? f.source_url,
      location: tp.location ?? f.location,
      salary_amount: tp.salary_amount ?? f.salary_amount,
      salary_period:
        (tp.salary_period as SalaryPeriod | undefined) ?? f.salary_period,
      benefits: tp.benefits ?? f.benefits,
      requirements: tp.requirements ?? f.requirements,
    }));
    setErrors({});
  };

  // Autocompletado desde el link: descarga vía Rust y rellena SOLO campos vacíos.
  const autofill = async () => {
    const url = form.source_url.trim();
    if (!url || importing) return;
    setImporting(true);
    setImportMsg("");
    try {
      const { offer } = await importFromLink(url);
      setForm((f) => {
        const next = { ...f };
        if (!next.company_name.trim()) {
          next.company_name = offer.company ?? offer.title ?? "";
        }
        if (!next.location?.trim() && offer.location) next.location = offer.location;
        if (!next.salary_amount && offer.salary_amount != null) {
          next.salary_amount = String(offer.salary_amount);
          if (offer.salary_period) next.salary_period = offer.salary_period;
        }
        if (next.requirements.length === 0 && offer.requirements?.length) {
          next.requirements = offer.requirements;
        }
        // Se conserva el link original que pegó el usuario.
        return next;
      });
      const gotSomething =
        offer.company || offer.title || offer.location || offer.salary_amount != null;
      setImportMsg(gotSomething ? "ok" : "partial");
    } catch {
      setImportMsg("fail");
    } finally {
      setImporting(false);
    }
  };

  const benefitQuery = benefitInput.trim().toLowerCase();
  const selectedBenefits = useMemo(
    () => new Set(form.benefits.map((b) => b.toLowerCase())),
    [form.benefits],
  );

  const filteredCatalog = useMemo(() => {
    return catalog.filter(
      (b) =>
        !selectedBenefits.has(b.name.toLowerCase()) &&
        (!benefitQuery || b.name.toLowerCase().includes(benefitQuery)),
    );
  }, [catalog, benefitQuery, selectedBenefits]);

  const snippetBenefitOptions = snippets.benefits.filter(
    (name) =>
      !selectedBenefits.has(name.toLowerCase()) &&
      (!benefitQuery || name.toLowerCase().includes(benefitQuery)),
  );

  const benefitOptions = useMemo(() => {
    const names = [
      ...filteredCatalog.map((b) => b.name),
      ...snippetBenefitOptions,
    ];
    return [...new Set(names)];
  }, [filteredCatalog, snippetBenefitOptions]);

  const reqQuery = reqInput.trim().toLowerCase();
  const snippetReqOptions = snippets.requirements.filter(
    (text) =>
      !form.requirements.some((r) => r.toLowerCase() === text.toLowerCase()) &&
      (!reqQuery || text.toLowerCase().includes(reqQuery)),
  );

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.company_name.trim()) e.company_name = t("create.required");
    if (!isValidUrl(form.source_url)) e.source_url = t("create.urlInvalid");
    if (form.salary_amount && Number.isNaN(Number(form.salary_amount)))
      e.salary_amount = t("create.notNumeric");
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    const payload = {
      type: form.type,
      company_name: form.company_name.trim(),
      source_url: form.source_url.trim() || null,
      location: form.location.trim() || null,
      salary_amount: form.salary_amount ? Number(form.salary_amount) : null,
      salary_period: form.salary_period,
      benefits: form.benefits,
      requirements: form.requirements,
    };
    const oppId = editingId
      ? (await update({ id: editingId, ...payload }), editingId)
      : await create(payload);
    if (form.type === "freelance") {
      const fl = form.freelance;
      await upsertFreelanceDetails(oppId, {
        client_name: fl.client_name.trim() || null,
        rate_type: fl.rate_type || null,
        rate_amount: fl.rate_amount ? Number(fl.rate_amount) : null,
        currency: fl.currency || "MXN",
        estimated_hours: fl.estimated_hours ? Number(fl.estimated_hours) : null,
        due_date: fl.due_date || null,
        payment_status: fl.payment_status,
        payment_notes: fl.payment_notes.trim() || null,
      });
    }
    close();
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="bottom"
      width={734}
      title={editingId ? t("create.editTitle") : t("create.newTitle")}
      className="max-h-[85vh]"
    >
      <div
        className="flex flex-col gap-5 p-6"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => set("type", form.type === "job" ? "freelance" : "job")}
            className="flex w-fit cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] text-neutral-500 hover:bg-neutral-100"
          >
            <Briefcase size={13} />
            {t("create.typePrefix")}{" "}
            <span className="font-medium text-neutral-900">
              {t(form.type === "job" ? "type.jobOffer" : "type.freelance")}
            </span>
          </button>
          {templates.length > 0 && (
            <StyledSelect
              value={templateId}
              onChange={applyTemplate}
              options={[
                { value: "", label: t("create.templatePlaceholder") },
                ...templates.map((tp) => ({ value: tp.name, label: tp.name })),
              ]}
              className="w-44"
            />
          )}
        </div>

        <div className="flex flex-col gap-1">
          <InlineField
            value={form.company_name}
            onChange={(v) => set("company_name", v)}
            placeholder={t("create.companyPlaceholder")}
            inputClassName="text-2xl font-medium"
            className="border-b-0 focus-within:border-b focus-within:border-neutral-300"
          />
          {errors.company_name && (
            <p className="text-xs text-red-500">{errors.company_name}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <Link size={14} className="shrink-0 text-neutral-400" />
          <span className="w-28 sm:w-40 shrink-0 text-[13px] text-neutral-500">
            {t("create.linkLabel")}
          </span>
          <InlineField
            value={form.source_url}
            onChange={(v) => {
              set("source_url", v);
              setImportMsg("");
            }}
            placeholder="https://..."
            inputClassName="text-[13px] text-blue-600"
            className="flex-1"
          />
          {!editingId && form.source_url.trim() && (
            <button
              type="button"
              onClick={autofill}
              disabled={importing}
              title={t("create.autofillHint")}
              className="flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-neutral-200 px-2.5 py-1 text-[12px] text-neutral-600 hover:bg-neutral-100 disabled:opacity-50"
            >
              <Sparkles size={12} />
              {importing ? t("create.autofillLoading") : t("create.autofill")}
            </button>
          )}
          {errors.source_url && (
            <p className="text-xs text-red-500">{errors.source_url}</p>
          )}
        </div>
        {!editingId && importMsg && (
          <p className={`-mt-3 pl-11 text-[12px] ${importMsg === "fail" ? "text-red-500" : "text-neutral-500"}`}>
            {importMsg === "fail"
              ? t("create.autofill_fail")
              : importMsg === "partial"
                ? t("create.autofill_partial")
                : t("create.autofill_ok")}
          </p>
        )}

        <div className="flex items-center gap-3">
          <MapPin size={14} className="shrink-0 text-neutral-400" />
          <span className="w-28 sm:w-40 shrink-0 text-[13px] text-neutral-500">
            {t("create.locationLabel")}
          </span>
          <InlineField
            value={form.location}
            onChange={(v) => set("location", v)}
            placeholder={t("create.locationPlaceholder")}
            className="flex-1"
          />
        </div>

        <div className="flex items-center gap-3">
          <CircleDollarSign size={14} className="shrink-0 text-neutral-400" />
          <span className="w-28 sm:w-40 shrink-0 text-[13px] text-neutral-500">
            {t("create.salaryLabel")}
          </span>
          <InlineField
            value={form.salary_amount}
            onChange={(v) => set("salary_amount", v)}
            placeholder="$000.00"
            type="number"
            className="w-28"
          />
          <StyledSelect
            value={form.salary_period}
            onChange={(v) => set("salary_period", v as SalaryPeriod)}
            options={PERIODS.map((p) => ({ value: p, label: t(`period.${p}`) }))}
            className="w-32 shrink-0"
          />
          {errors.salary_amount && (
            <p className="text-xs text-red-500">{errors.salary_amount}</p>
          )}
        </div>

        {form.type === "freelance" && (
          <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4">
            <p className="text-[12px] font-medium uppercase tracking-wide text-neutral-400">
              {t("freelance.blockTitle")}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[12px] text-neutral-500">{t("freelance.client")}</span>
                <InlineField
                  value={form.freelance.client_name}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      freelance: { ...f.freelance, client_name: v },
                    }))
                  }
                  placeholder={t("freelance.clientPlaceholder")}
                  className="border border-neutral-200 rounded-lg px-2 py-1.5"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] text-neutral-500">{t("freelance.rateType")}</span>
                <StyledSelect
                  value={form.freelance.rate_type}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      freelance: {
                        ...f.freelance,
                        rate_type: v as FreelanceRateType | "",
                      },
                    }))
                  }
                  options={[
                    { value: "", label: "—" },
                    { value: "hourly", label: t("freelance.rateHourly") },
                    { value: "fixed", label: t("freelance.rateFixed") },
                  ]}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] text-neutral-500">{t("freelance.rate")}</span>
                <InlineField
                  value={form.freelance.rate_amount}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      freelance: { ...f.freelance, rate_amount: v },
                    }))
                  }
                  placeholder="0.00"
                  type="number"
                  className="border border-neutral-200 rounded-lg px-2 py-1.5"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] text-neutral-500">{t("freelance.currency")}</span>
                <InlineField
                  value={form.freelance.currency}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      freelance: { ...f.freelance, currency: v.toUpperCase().slice(0, 4) },
                    }))
                  }
                  placeholder="MXN"
                  className="border border-neutral-200 rounded-lg px-2 py-1.5"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] text-neutral-500">{t("freelance.hours")}</span>
                <InlineField
                  value={form.freelance.estimated_hours}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      freelance: { ...f.freelance, estimated_hours: v },
                    }))
                  }
                  placeholder="0"
                  type="number"
                  className="border border-neutral-200 rounded-lg px-2 py-1.5"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] text-neutral-500">{t("freelance.dueDate")}</span>
                <input
                  type="date"
                  value={form.freelance.due_date}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      freelance: { ...f.freelance, due_date: e.target.value },
                    }))
                  }
                  className="h-9 rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-400"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] text-neutral-500">{t("freelance.paymentStatus")}</span>
                <StyledSelect
                  value={form.freelance.payment_status}
                  onChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      freelance: {
                        ...f.freelance,
                        payment_status: v as PaymentStatus,
                      },
                    }))
                  }
                  options={PAYMENT_STATUSES.map((s) => ({
                    value: s,
                    label: t(`payStatus.${s}`),
                  }))}
                />
              </label>
            </div>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-neutral-500">{t("freelance.notes")}</span>
              <input
                value={form.freelance.payment_notes}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    freelance: { ...f.freelance, payment_notes: e.target.value },
                  }))
                }
                placeholder={t("freelance.notesPlaceholder")}
                className="rounded-lg border border-neutral-200 px-2 py-1.5 text-[13px] outline-none focus:border-neutral-400"
              />
            </label>
            {(() => {
              const total = freelanceTotalPreview(form.freelance);
              if (total == null) return null;
              return (
                <p className="text-[13px] text-neutral-600">
                  {t("freelance.estimatedTotal")}: <strong>{total.toLocaleString()} {form.freelance.currency || "MXN"}</strong>
                </p>
              );
            })()}
          </div>
        )}

        {form.type !== "freelance" && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <Boxes size={14} className="shrink-0 text-neutral-400" />
            <span className="w-28 sm:w-40 shrink-0 text-[13px] text-neutral-500">
              {t("create.benefitsLabel")}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pl-8">
            {form.benefits.map((b) => (
              <span
                key={b}
                className="flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 py-1 pl-2.5 pr-1.5 text-[12px] text-blue-700"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                {b}
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      benefits: f.benefits.filter((x) => x !== b),
                    }))
                  }
                  aria-label={t("create.removeItem", { name: b })}
                  className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-blue-400 transition-colors hover:bg-blue-100 hover:text-blue-700"
                >
                  <X size={10} />
                </button>
              </span>
            ))}
            <SuggestInput
              value={benefitInput}
              onChange={setBenefitInput}
              options={benefitOptions}
              onPick={addBenefit}
              onSubmit={() => addBenefit(benefitInput)}
              placeholder={t("create.addBenefit")}
              inputClassName="w-24 bg-transparent text-[13px] outline-none placeholder:text-neutral-400"
            />
          </div>
        </div>
        )}

        <div className="flex flex-col gap-2">
          <span className="pl-8 text-[13px] text-neutral-500">
            {t("create.requirementsLabel")}
          </span>
          <ol className="flex flex-col gap-1.5 pl-8">
            {form.requirements.map((req, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-4 text-right text-[13px] text-neutral-400">
                  {i + 1}.
                </span>
                <input
                  value={req}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      requirements: f.requirements.map((r, j) =>
                        j === i ? e.target.value : r,
                      ),
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setReqInput("");
                    }
                    if (e.key === "Backspace" && !req) {
                      setForm((f) => ({
                        ...f,
                        requirements: f.requirements.filter((_, j) => j !== i),
                      }));
                    }
                  }}
                  className="w-full border-b border-transparent pb-0.5 text-[13px] outline-none focus:border-neutral-300"
                />
              </li>
            ))}
            <li className="flex items-center gap-2">
              <span className="w-4 text-right text-[13px] text-neutral-400">
                {form.requirements.length + 1}.
              </span>
              <SuggestInput
                value={reqInput}
                onChange={setReqInput}
                options={snippetReqOptions}
                onPick={addRequirement}
                onSubmit={() => addRequirement(reqInput)}
                placeholder={t("create.addRequirement")}
                className="w-full"
                inputClassName="w-full border-b border-transparent pb-0.5 text-[13px] outline-none placeholder:text-neutral-400 focus:border-neutral-300"
              />
            </li>
          </ol>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={close}
            className="cursor-pointer rounded-[10px] px-4 py-2 text-[13px] text-neutral-600 hover:bg-neutral-100"
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            onClick={save}
            className="cursor-pointer rounded-[10px] bg-neutral-900 px-4 py-2 text-[13px] text-white hover:bg-neutral-700"
          >
            {t("common.save")}
          </button>
        </div>
      </div>
    </Drawer>
  );
}
