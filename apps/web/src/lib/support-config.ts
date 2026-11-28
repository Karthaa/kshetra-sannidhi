import { isUpiId } from "./upi";

/**
 * Payment details for the support page. They are configuration, never code:
 * they are read from the server's environment and nothing is built in.
 * With nothing configured the page shows a "not open yet" state.
 *
 * Set in apps/web/.env.local (or the host's environment), then restart the server:
 *   SUPPORT_UPI_ID        the UPI address that receives support
 *   SUPPORT_UPI_NAME      the name shown to the payer (defaults to the creator's name)
 *   SUPPORT_BANK_ENABLED  "true" to show bank transfer details; anything else keeps them hidden
 *   SUPPORT_BANK_ACCOUNT, SUPPORT_BANK_IFSC, SUPPORT_BANK_NAME, SUPPORT_BANK_BRANCH
 *   SUPPORT_BANK_HOLDER   the account holder (defaults to the creator's name)
 */
export interface UpiDetails {
  id: string;
  name: string;
}

export interface BankDetails {
  holder: string;
  account: string;
  ifsc: string;
  bank: string;
  branch: string | null;
}

export interface SupportConfig {
  upi: UpiDetails | null;
  bank: BankDetails | null;
}

type Env = Record<string, string | undefined>;

function value(env: Env, key: string): string {
  return (env[key] ?? "").trim();
}

/** Reads and checks the payment configuration. Anything missing or malformed switches that method off. */
export function readSupportConfig(env: Env = process.env, defaultName = ""): SupportConfig {
  const id = value(env, "SUPPORT_UPI_ID");
  const name = value(env, "SUPPORT_UPI_NAME") || defaultName;
  const upi = isUpiId(id) && name ? { id, name } : null;

  let bank: BankDetails | null = null;
  if (value(env, "SUPPORT_BANK_ENABLED").toLowerCase() === "true") {
    // Left blank, the account holder is the creator, written as on the rest of the site.
    const holder = value(env, "SUPPORT_BANK_HOLDER") || defaultName;
    const account = value(env, "SUPPORT_BANK_ACCOUNT");
    const ifsc = value(env, "SUPPORT_BANK_IFSC").toUpperCase();
    const bankName = value(env, "SUPPORT_BANK_NAME");
    const complete = holder && bankName && /^[0-9]{6,20}$/.test(account) && /^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc);
    if (complete) bank = { holder, account, ifsc, bank: bankName, branch: value(env, "SUPPORT_BANK_BRANCH") || null };
  }
  return { upi, bank };
}
