import { useCallback, useEffect, useState } from "react";
import { useT, useLocale } from "../../i18n/useT";
import {
  addPayment,
  deletePayment,
  freelanceOutstanding,
  freelanceTotal,
  getFreelanceDetails,
  listPayments,
  type FreelanceDetails,
  type Payment,
} from "../../db";

/** Bloque freelance del detalle: datos de cobro + registro de pagos. */
export default function FreelancePanel({ opportunityId }: { opportunityId: string }) {
  const t = useT();
  const locale = useLocale();
  const [details, setDetails] = useState<FreelanceDetails | null>(null);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [paidAt, setPaidAt] = useState("");

  const reload = useCallback(async () => {
    const [d, p] = await Promise.all([
      getFreelanceDetails(opportunityId),
      listPayments(opportunityId),
    ]);
    setDetails(d);
    setPayments(p);
  }, [opportunityId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  if (!details) {
    return (
      <p className="pl-6 text-[13px] text-neutral-400 lg:pl-24">
        {t("freelance.empty")}
      </p>
    );
  }

  const total = freelanceTotal(details);
  const outstanding = freelanceOutstanding(details);
  const money = (n: number | null) =>
    n == null ? "—" : `${n.toLocaleString(locale)} ${details.currency}`;

  const add = async () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return;
    await addPayment({
      opportunity_id: opportunityId,
      amount: n,
      currency: details.currency,
      paid_at: paidAt ? new Date(paidAt).toISOString() : undefined,
      note: note.trim() || null,
    });
    setAmount("");
    setNote("");
    setPaidAt("");
    await reload();
  };

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 pl-6 lg:pl-24">
      <div className="flex flex-wrap gap-x-8 gap-y-1 text-[13px]">
        {details.client_name && (
          <span>
            <span className="text-neutral-400">{t("freelance.client")}: </span>
            {details.client_name}
          </span>
        )}
        {details.rate_type && (
          <span>
            <span className="text-neutral-400">{t("freelance.rate")}: </span>
            {details.rate_amount?.toLocaleString(locale)} {details.currency}
            {" / "}
            {details.rate_type === "hourly"
              ? t("freelance.rateHourly")
              : t("freelance.rateFixed")}
            {details.rate_type === "hourly" && details.estimated_hours != null &&
              ` × ${details.estimated_hours}h`}
          </span>
        )}
        <span>
          <span className="text-neutral-400">{t("freelance.estimatedTotal")}: </span>
          {money(total)}
        </span>
        <span>
          <span className="text-neutral-400">{t("freelance.paid")}: </span>
          {money(details.paid_amount)}
        </span>
        <span className="font-medium">
          <span className="text-neutral-400">{t("freelance.outstanding")}: </span>
          {money(outstanding)}
        </span>
        {details.due_date && (
          <span>
            <span className="text-neutral-400">{t("freelance.dueDate")}: </span>
            {new Date(details.due_date).toLocaleDateString(locale)}
          </span>
        )}
        <span>
          <span className="text-neutral-400">{t("freelance.paymentStatus")}: </span>
          {t(`payStatus.${details.payment_status}`)}
        </span>
      </div>
      {details.payment_notes && (
        <p className="text-[12px] text-neutral-500">{details.payment_notes}</p>
      )}

      <div className="border-t border-neutral-100 pt-3">
        <p className="mb-2 text-[12px] font-medium text-neutral-500">
          {t("freelance.payments")}
        </p>
        {payments.length > 0 && (
          <ul className="mb-2 flex flex-col gap-1">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center gap-2 text-[13px]">
                <span className="text-neutral-500">
                  {new Date(p.paid_at).toLocaleDateString(locale)}
                </span>
                <span className="font-medium">
                  {p.amount.toLocaleString(locale)} {p.currency}
                </span>
                {p.note && <span className="text-neutral-400">{p.note}</span>}
                <button
                  onClick={() => void deletePayment(p.id).then(reload)}
                  className="cursor-pointer text-[11px] text-neutral-400 hover:text-red-500"
                >
                  {t("common.delete")}
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={t("freelance.amountPlaceholder")}
            className="h-8 w-28 rounded-lg border border-neutral-200 px-2 text-[13px] outline-none focus:border-neutral-400"
          />
          <input
            type="date"
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
            className="h-8 rounded-lg border border-neutral-200 px-2 text-[13px] outline-none focus:border-neutral-400"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("freelance.paymentNote")}
            className="h-8 min-w-40 flex-1 rounded-lg border border-neutral-200 px-2 text-[13px] outline-none focus:border-neutral-400"
          />
          <button
            onClick={() => void add()}
            disabled={!amount || Number(amount) <= 0}
            className="cursor-pointer rounded-lg bg-neutral-900 px-3 py-1.5 text-[12px] text-white hover:bg-neutral-700 disabled:opacity-40"
          >
            {t("freelance.addPayment")}
          </button>
        </div>
      </div>
    </div>
  );
}
