"use client";

import { Info, Smartphone } from "lucide-react";
import qrcode from "qrcode-generator";
import { useId, useMemo, useState } from "react";
import type { BankDetails, UpiDetails } from "@/lib/support-config";
import type { SupportStrings } from "@/lib/support-strings";
import { PRESET_AMOUNTS, formatRupees, parseAmount, upiLink } from "@/lib/upi";
import { CopyButton } from "./CopyButton";

type Choice = (typeof PRESET_AMOUNTS)[number] | "custom" | null;

/** The UPI payment link drawn as a QR code. It is made in the browser from the configured address; nothing is fetched. */
function UpiQr({ value, label }: { value: string; label: string }) {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const count = qr.getModuleCount();
    const quiet = 4;
    let d = "";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(row, col)) d += `M${col + quiet} ${row + quiet}h1v1h-1z`;
      }
    }
    return { path: d, size: count + quiet * 2 };
  }, [value]);
  return (
    // A QR code must stay dark on white to be read, whatever the page colours are.
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className="h-48 w-48 rounded-[var(--radius-control)] border border-line bg-white">
      <path d={path} fill="#000" />
    </svg>
  );
}

function Row({ label, value, copyable, t }: { label: string; value: string; copyable: boolean; t: SupportStrings }) {
  return (
    <div className="grid items-center gap-x-4 gap-y-1 border-t border-line py-3 sm:grid-cols-[11rem_1fr_auto]">
      <dt className="text-[0.93rem] text-ink-mute">{label}</dt>
      <dd className="tabular min-w-0 select-all break-all font-semibold" lang="en">{value}</dd>
      {copyable && (
        <dd><CopyButton text={value} labels={{ copy: t.copy, copied: t.copied, failed: t.copyFailed, name: t.copyLabel.replace("{what}", label) }} /></dd>
      )}
    </div>
  );
}

/**
 * Amount choice and UPI payment for the support page.
 * It prepares a payment and stops there: it never learns whether one was made, and never says one was.
 * With no UPI address configured, the choices are shown switched off with a plain explanation.
 */
export function SupportPanel({ upi, bank, t }: { upi: UpiDetails | null; bank: BankDetails | null; t: SupportStrings }) {
  const uid = useId();
  const [choice, setChoice] = useState<Choice>(null);
  const [custom, setCustom] = useState("");

  const customAmount = parseAmount(custom);
  const amount = choice === "custom" ? customAmount : choice;
  const customInvalid = choice === "custom" && custom.trim() !== "" && customAmount === null;
  const link = upi && amount ? upiLink({ id: upi.id, name: upi.name, amount, note: t.note }) : null;
  const shown = amount ? formatRupees(amount) : "";

  const option = "relative flex min-h-12 min-w-[5.5rem] cursor-pointer items-center justify-center rounded-[var(--radius-control)] border border-line-strong bg-surface px-4 text-[1.05rem] font-semibold transition-colors duration-[var(--duration-fast)] has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:text-brand has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";

  return (
    <div>
      {!upi && (
        <div role="note" className="mb-5 flex items-start gap-3 rounded-[var(--radius-panel)] border border-line-strong bg-sunken/70 p-4">
          <Info size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-mute" />
          <div>
            <p className="font-semibold">{bank ? t.upiSetupTitle : t.setupTitle}</p>
            <p className="mt-1 text-[0.97rem] text-ink-soft">{bank ? t.upiSetupBody : t.setupBody}</p>
          </div>
        </div>
      )}

      <fieldset disabled={!upi}>
        <legend className="sr-only">{t.amountLegend}</legend>
        <div className="flex flex-wrap gap-2.5">
          {PRESET_AMOUNTS.map((a) => (
            <label key={a} className={option}>
              <input type="radio" name={`${uid}-amount`} value={a} checked={choice === a} onChange={() => setChoice(a)} className="sr-only" />
              <span className="tabular" lang="en">{formatRupees(a)}</span>
            </label>
          ))}
          <label className={option}>
            <input type="radio" name={`${uid}-amount`} value="custom" checked={choice === "custom"} onChange={() => setChoice("custom")} className="sr-only" />
            <span>{t.custom}</span>
          </label>
        </div>

        {choice === "custom" && (
          <div className="mt-4 max-w-xs">
            <label htmlFor={`${uid}-custom`} className="mb-1 block text-[0.9rem] font-semibold text-ink-soft">{t.customLabel}</label>
            <span className="relative block">
              <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute">₹</span>
              <input
                id={`${uid}-custom`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                aria-invalid={customInvalid || undefined}
                aria-describedby={`${uid}-custom-hint`}
                className="field tabular pl-8"
              />
            </span>
            <p id={`${uid}-custom-hint`} className={`mt-1.5 text-[0.88rem] ${customInvalid ? "font-semibold text-st-disputed" : "text-ink-mute"}`} role={customInvalid ? "alert" : undefined}>
              {customInvalid ? t.customError : t.customHint}
            </p>
          </div>
        )}
      </fieldset>

      {upi && !link && <p className="mt-5 text-[0.95rem] text-ink-mute">{t.chooseFirst}</p>}

      {upi && link && (
        <div className="mt-6 grid items-start gap-x-8 gap-y-6 rounded-[var(--radius-panel)] border border-line bg-surface p-5 sm:grid-cols-[auto_1fr] md:p-6">
          <figure>
            <UpiQr value={link} label={t.qrAlt.replace("{amount}", shown)} />
            <figcaption className="mt-2 text-center text-[0.88rem] text-ink-mute">{t.qrCaption}</figcaption>
          </figure>
          <div className="min-w-0">
            <a href={link} className="btn btn-primary">
              <Smartphone size={18} aria-hidden="true" />
              {t.pay.replace("{amount}", shown)}
            </a>
            <p className="mt-2.5 max-w-prose text-[0.9rem] text-ink-mute">{t.payHint}</p>
            <dl className="mt-4 border-b border-line">
              <Row label={t.payee} value={upi.name} copyable={false} t={t} />
              <Row label={t.upiId} value={upi.id} copyable t={t} />
            </dl>
          </div>
        </div>
      )}

      {bank && (
        <section aria-labelledby={`${uid}-bank`} className="mt-10">
          <h3 id={`${uid}-bank`} className="h-sub">{t.bankTitle}</h3>
          <p className="mt-1.5 text-[0.97rem] text-ink-soft">{t.bankLead}</p>
          <dl className="mt-3 border-b border-line">
            <Row label={t.bank.holder} value={bank.holder} copyable t={t} />
            <Row label={t.bank.account} value={bank.account} copyable t={t} />
            <Row label={t.bank.ifsc} value={bank.ifsc} copyable t={t} />
            {bank.branch && <Row label={t.bank.branch} value={bank.branch} copyable={false} t={t} />}
            <Row label={t.bank.bank} value={bank.bank} copyable={false} t={t} />
          </dl>
        </section>
      )}
    </div>
  );
}
