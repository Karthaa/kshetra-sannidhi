/**
 * UPI helpers shared by the server and the browser. Nothing here reads configuration,
 * and nothing here can tell whether a payment happened: only the payer's own UPI app can.
 */

/** A UPI payment address: a handle, "@", a provider code. Checked strictly because it is placed in a payment link. */
const UPI_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{1,254}@[A-Za-z][A-Za-z0-9]{1,63}$/;

export function isUpiId(value: string): boolean {
  return UPI_ID.test(value);
}

export const PRESET_AMOUNTS = [51, 101, 251] as const;
export const MIN_AMOUNT = 1;
/** The usual ceiling for one UPI payment. */
export const MAX_AMOUNT = 100_000;

/** Whole rupees typed by a visitor, or null when it is not an amount this page can use. */
export function parseAmount(raw: string): number | null {
  const text = raw.trim();
  if (!/^[0-9]{1,6}$/.test(text)) return null;
  const amount = Number.parseInt(text, 10);
  return amount >= MIN_AMOUNT && amount <= MAX_AMOUNT ? amount : null;
}

export function formatRupees(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

/**
 * The standard UPI payment link. A UPI app opens it on a phone, and the same text is what the QR code holds.
 * It only prepares a payment; the payer still checks and approves it in their own app.
 */
export function upiLink({ id, name, amount, note }: { id: string; name: string; amount: number; note: string }): string {
  // The address is validated above and is left as written; some UPI apps do not accept an encoded "@".
  return `upi://pay?pa=${id}&pn=${encodeURIComponent(name)}&am=${amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;
}
