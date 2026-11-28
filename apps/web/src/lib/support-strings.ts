import type { Dictionary } from "@/i18n";

/** Text for the support panel. Plain strings only, so it can cross to the browser. `{amount}` and `{what}` are filled in there. */
export interface SupportStrings {
  giveTitle: string;
  amountLegend: string;
  custom: string;
  customLabel: string;
  customHint: string;
  customError: string;
  pay: string;
  payHint: string;
  qrAlt: string;
  qrCaption: string;
  payee: string;
  upiId: string;
  copy: string;
  copied: string;
  copyFailed: string;
  copyLabel: string;
  chooseFirst: string;
  setupTitle: string;
  setupBody: string;
  upiSetupTitle: string;
  upiSetupBody: string;
  note: string;
  bankTitle: string;
  bankLead: string;
  bank: { holder: string; account: string; ifsc: string; branch: string; bank: string };
}

export function supportStrings(dict: Dictionary): SupportStrings {
  const t = dict.ui.support;
  return {
    giveTitle: t.giveTitle,
    amountLegend: t.amountLegend,
    custom: t.custom,
    customLabel: t.customLabel,
    customHint: t.customHint,
    customError: t.customError,
    pay: t.pay("{amount}"),
    payHint: t.payHint,
    qrAlt: t.qrAlt("{amount}"),
    qrCaption: t.qrCaption,
    payee: t.payee,
    upiId: t.upiId,
    copy: t.copy,
    copied: t.copied,
    copyFailed: t.copyFailed,
    copyLabel: t.copyLabel("{what}"),
    chooseFirst: t.chooseFirst,
    setupTitle: t.setupTitle,
    setupBody: t.setupBody,
    upiSetupTitle: t.upiSetupTitle,
    upiSetupBody: t.upiSetupBody,
    note: t.paymentNote,
    bankTitle: t.bankTitle,
    bankLead: t.bankLead,
    bank: t.bank,
  };
}
