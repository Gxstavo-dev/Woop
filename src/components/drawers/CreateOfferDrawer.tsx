import { useEffect, useMemo, useState } from "react";
import {
  Boxes,
  Briefcase,
  CircleDollarSign,
  Link,
  MapPin,
  X,
} from "lucide-react";
import Drawer from "../drawer/Drawer";
import InlineField from "../fields/InlineField";
import { useDrawerStore } from "../../store/useDrawerStore";
import { useOpportunitiesStore } from "../../store/useOpportunities";
import { useSettingsStore } from "../../store/useSettings";
import {
  getOpportunityById,
  listBenefits,
  type Benefit,
  type OpportunityFull,
  type OpportunityType,
  type SalaryPeriod,
} from "../../db";

const PERIODS: { value: SalaryPeriod; label: string }[] = [
  { value: "hourly", label: "hora" },
  { value: "daily", label: "día" },
  { value: "weekly", label: "semana" },
  { value: "biweekly", label: "quincena" },
  { value: "monthly", label: "mes" },
  { value: "project", label: "proyecto" },
];

const isValidUrl = (v: string) => {
  if (!v.trim()) return true;
  try {
    new URL(v.trim());
    return true;
  } catch {
    return false;
  }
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
};

function fromOpportunity(opp: OpportunityFull): FormState {
  return {
    type: opp.type,
    company_name: opp.company_name,
    source_url: opp.source_url ?? "",
    location: opp.location ?? "",
    salary_amount: opp.salary_amount?.toString() ?? "",
    salary_period: opp.salary_period,
    benefits: opp.benefits.map((b) => b.name),
    requirements: opp.requirements.map((r) => r.text),
  };
}

export default function CreateOfferDrawer() {
  const { view, selectedOpportunityId, close } = useDrawerStore();
  const open = view === "create";
  const editingId = selectedOpportunityId;
  const { create, update } = useOpportunitiesStore();
  const settings = useSettingsStore((s) => s.settings);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [benefitInput, setBenefitInput] = useState("");
  const [reqInput, setReqInput] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [catalog, setCatalog] = useState<Benefit[]>([]);

  useEffect(() => {
    if (!open) return;
    listBenefits().then(setCatalog);
    if (editingId) {
      getOpportunityById(editingId).then((opp) => {
        if (opp) {
          setForm(fromOpportunity(opp));
          setErrors({});
        }
      });
    } else {
      setForm({
        ...EMPTY,
        salary_period: (settings?.salaryPeriod as SalaryPeriod) ?? "weekly",
      });
      setErrors({});
    }
  }, [open, editingId, settings?.salaryPeriod]);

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

  const filteredCatalog = useMemo(() => {
    const q = benefitInput.trim().toLowerCase();
    const selected = new Set(form.benefits.map((b) => b.toLowerCase()));
    return catalog.filter(
      (b) =>
        !selected.has(b.name.toLowerCase()) &&
        (!q || b.name.toLowerCase().includes(q)),
    );
  }, [catalog, benefitInput, form.benefits]);

  const validate = (): boolean => {
    const e: Record<string, string> = {};
    if (!form.company_name.trim()) e.company_name = "Requerido";
    if (!isValidUrl(form.source_url)) e.source_url = "URL inválida";
    if (form.salary_amount && Number.isNaN(Number(form.salary_amount)))
      e.salary_amount = "Debe ser numérico";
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
    if (editingId) {
      await update({ id: editingId, ...payload });
    } else {
      await create(payload);
    }
    close();
  };

  return (
    <Drawer
      open={open}
      onClose={close}
      variant="bottom"
      width={734}
      title={editingId ? "Editar oferta" : "Nueva oferta"}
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
        <button
          type="button"
          onClick={() => set("type", form.type === "job" ? "freelance" : "job")}
          className="flex w-fit cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] text-neutral-500 hover:bg-neutral-100"
        >
          <Briefcase size={13} />
          Tipo:{" "}
          <span className="font-medium text-neutral-900">
            {form.type === "job" ? "Oferta de trabajo" : "Freelance"}
          </span>
        </button>

        <div className="flex flex-col gap-1">
          <InlineField
            value={form.company_name}
            onChange={(v) => set("company_name", v)}
            placeholder="Nombre de la empresa"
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
            Link de donde viste la oferta
          </span>
          <InlineField
            value={form.source_url}
            onChange={(v) => set("source_url", v)}
            placeholder="https://..."
            inputClassName="text-[13px] text-blue-600"
            className="flex-1"
          />
          {errors.source_url && (
            <p className="text-xs text-red-500">{errors.source_url}</p>
          )}
        </div>

        <div className="flex items-center gap-3">
          <MapPin size={14} className="shrink-0 text-neutral-400" />
          <span className="w-28 sm:w-40 shrink-0 text-[13px] text-neutral-500">
            Ubicación
          </span>
          <InlineField
            value={form.location}
            onChange={(v) => set("location", v)}
            placeholder="Ciudad, país"
            className="flex-1"
          />
        </div>

        <div className="flex items-center gap-3">
          <CircleDollarSign size={14} className="shrink-0 text-neutral-400" />
          <span className="w-28 sm:w-40 shrink-0 text-[13px] text-neutral-500">
            Sueldo
          </span>
          <InlineField
            value={form.salary_amount}
            onChange={(v) => set("salary_amount", v)}
            placeholder="$000.00"
            type="number"
            className="w-28"
          />
          <select
            value={form.salary_period}
            onChange={(e) =>
              set("salary_period", e.target.value as SalaryPeriod)
            }
            className="h-8 cursor-pointer rounded-lg border border-neutral-200 bg-white px-2 text-[13px] outline-none focus:border-neutral-300"
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
          {errors.salary_amount && (
            <p className="text-xs text-red-500">{errors.salary_amount}</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <Boxes size={14} className="shrink-0 text-neutral-400" />
            <span className="w-28 sm:w-40 shrink-0 text-[13px] text-neutral-500">
              Beneficios/Prestaciones
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pl-8">
            {form.benefits.map((b) => (
              <span
                key={b}
                className="flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[12px] text-blue-600"
              >
                {b}
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      benefits: f.benefits.filter((x) => x !== b),
                    }))
                  }
                  aria-label={`Quitar ${b}`}
                  className="cursor-pointer hover:text-blue-800"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
            <input
              value={benefitInput}
              onChange={(e) => setBenefitInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addBenefit(benefitInput);
                }
              }}
              list="benefits-catalog"
              placeholder="+ Agregar"
              className="w-24 bg-transparent text-[13px] outline-none placeholder:text-neutral-400"
            />
            <datalist id="benefits-catalog">
              {filteredCatalog.map((b) => (
                <option key={b.id} value={b.name} />
              ))}
            </datalist>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="pl-8 text-[13px] text-neutral-500">
            Requisitos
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
              <input
                value={reqInput}
                onChange={(e) => setReqInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRequirement(reqInput);
                  }
                }}
                placeholder="Agregar requisito"
                className="w-full border-b border-transparent pb-0.5 text-[13px] outline-none placeholder:text-neutral-400 focus:border-neutral-300"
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
            Cancelar
          </button>
          <button
            type="button"
            onClick={save}
            className="cursor-pointer rounded-[10px] bg-neutral-900 px-4 py-2 text-[13px] text-white hover:bg-neutral-700"
          >
            Guardar
          </button>
        </div>
      </div>
    </Drawer>
  );
}
