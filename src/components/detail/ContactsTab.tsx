import { useCallback, useEffect, useState } from "react";
import { Copy, Link2, Mail, Pencil, Phone, Trash2, UserPlus } from "lucide-react";
import { openUrl } from "@tauri-apps/plugin-opener";
import {
  addContact,
  listContacts,
  removeContact,
  updateContact,
  type Contact,
} from "../../db";
import { useT } from "../../i18n/useT";

interface FormState {
  name: string;
  role: string;
  email: string;
  phone: string;
  linkedin_url: string;
  notes: string;
}

const EMPTY: FormState = {
  name: "",
  role: "",
  email: "",
  phone: "",
  linkedin_url: "",
  notes: "",
};

function toForm(c: Contact): FormState {
  return {
    name: c.name,
    role: c.role ?? "",
    email: c.email ?? "",
    phone: c.phone ?? "",
    linkedin_url: c.linkedin_url ?? "",
    notes: c.notes ?? "",
  };
}

const inputCls =
  "h-8 w-full rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-400";

function ContactForm({
  initial,
  onSubmit,
  onCancel,
}: {
  initial?: Contact;
  onSubmit: (data: FormState) => Promise<void>;
  onCancel: () => void;
}) {
  const t = useT();
  const [f, setF] = useState<FormState>(initial ? toForm(initial) : EMPTY);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((p) => ({ ...p, [k]: e.target.value }));

  const submit = async () => {
    if (busy || !f.name.trim()) return;
    setBusy(true);
    try {
      await onSubmit(f);
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof FormState, placeholder: string, textarea = false) =>
    textarea ? (
      <textarea
        value={f[key]}
        onChange={set(key)}
        placeholder={placeholder}
        rows={2}
        className="w-full resize-none rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-[13px] text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-neutral-400"
      />
    ) : (
      <input
        value={f[key]}
        onChange={set(key)}
        placeholder={placeholder}
        className={inputCls}
      />
    );

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-neutral-50/60 p-3">
      <div className="grid grid-cols-2 gap-2">
        {field("name", t("contacts.name"))}
        {field("role", t("contacts.role"))}
        {field("email", t("contacts.email"))}
        {field("phone", t("contacts.phone"))}
      </div>
      {field("linkedin_url", t("contacts.linkedin"))}
      {field("notes", t("contacts.notes"), true)}
      <div className="flex justify-end gap-2">
        <button
          onClick={onCancel}
          className="cursor-pointer rounded-lg px-3 py-1 text-[12px] text-neutral-500 hover:bg-neutral-100"
        >
          {t("common.cancel")}
        </button>
        <button
          onClick={() => void submit()}
          disabled={busy || !f.name.trim()}
          className="cursor-pointer rounded-lg bg-neutral-900 px-3 py-1 text-[12px] text-white transition-opacity disabled:opacity-40"
        >
          {t("common.save")}
        </button>
      </div>
    </div>
  );
}

export default function ContactsTab({ opportunityId }: { opportunityId: string }) {
  const t = useT();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setContacts(await listContacts(opportunityId));
  }, [opportunityId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const copyEmail = async (c: Contact) => {
    if (!c.email) return;
    await navigator.clipboard.writeText(c.email).catch(() => {});
    setCopiedId(c.id);
    setTimeout(() => setCopiedId((v) => (v === c.id ? null : v)), 1500);
  };

  const toPayload = (f: FormState) => ({
    opportunity_id: opportunityId,
    name: f.name.trim(),
    role: f.role.trim() || null,
    email: f.email.trim() || null,
    phone: f.phone.trim() || null,
    linkedin_url: f.linkedin_url.trim() || null,
    notes: f.notes.trim() || null,
  });

  return (
    <div className="flex flex-col gap-3">
      {adding ? (
        <ContactForm
          onSubmit={async (f) => {
            await addContact(toPayload(f));
            setAdding(false);
            await reload();
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-neutral-300 px-3 py-1.5 text-[12px] text-neutral-500 transition-colors hover:border-neutral-400 hover:text-neutral-700"
        >
          <UserPlus size={13} /> {t("contacts.add")}
        </button>
      )}

      {contacts.length === 0 && !adding && (
        <p className="py-6 text-center text-[13px] text-neutral-400">
          {t("contacts.empty")}
        </p>
      )}

      <ul className="flex flex-col gap-2">
        {contacts.map((c) =>
          editingId === c.id ? (
            <li key={c.id}>
              <ContactForm
                initial={c}
                onSubmit={async (f) => {
                  await updateContact(c.id, {
                    name: f.name.trim(),
                    role: f.role.trim() || null,
                    email: f.email.trim() || null,
                    phone: f.phone.trim() || null,
                    linkedin_url: f.linkedin_url.trim() || null,
                    notes: f.notes.trim() || null,
                  });
                  setEditingId(null);
                  await reload();
                }}
                onCancel={() => setEditingId(null)}
              />
            </li>
          ) : (
            <li
              key={c.id}
              className="group rounded-xl border border-neutral-200 p-3"
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-neutral-900">
                    {c.name}
                    {c.role && (
                      <span className="ml-1.5 font-normal text-neutral-500">
                        · {c.role}
                      </span>
                    )}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-neutral-500">
                    {c.email && (
                      <span className="inline-flex items-center gap-1">
                        <Mail size={11} className="text-neutral-400" />
                        {c.email}
                      </span>
                    )}
                    {c.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone size={11} className="text-neutral-400" />
                        {c.phone}
                      </span>
                    )}
                  </div>
                  {c.notes && (
                    <p className="mt-1 whitespace-pre-wrap text-[12px] text-neutral-500">
                      {c.notes}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                  {c.email && (
                    <>
                      <button
                        onClick={() => void copyEmail(c)}
                        title={t("contacts.copyEmail")}
                        className="cursor-pointer rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                      >
                        {copiedId === c.id ? (
                          <span className="text-[10px] text-emerald-600">✓</span>
                        ) : (
                          <Copy size={13} />
                        )}
                      </button>
                      <button
                        onClick={() => void openUrl(`mailto:${c.email}`)}
                        title={t("contacts.openEmail")}
                        className="cursor-pointer rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                      >
                        <Mail size={13} />
                      </button>
                    </>
                  )}
                  {c.linkedin_url && (
                    <button
                      onClick={() => void openUrl(c.linkedin_url!)}
                      title={t("contacts.openLinkedin")}
                      className="cursor-pointer rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-blue-600"
                    >
                      <Link2 size={13} />
                    </button>
                  )}
                  <button
                    onClick={() => setEditingId(c.id)}
                    className="cursor-pointer rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                    aria-label={t("common.edit")}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    onClick={() => void removeContact(c.id).then(reload)}
                    className="cursor-pointer rounded p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                    aria-label={t("common.delete")}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
              {c.linkedin_url && (
                <button
                  onClick={() => void openUrl(c.linkedin_url!)}
                  className="mt-1 inline-flex cursor-pointer items-center gap-1 text-[11px] text-blue-600 hover:underline"
                >
                  <Link2 size={10} /> LinkedIn
                </button>
              )}
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
