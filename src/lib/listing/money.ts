/** How prices read in Pakistan: in lakh and crore. Amounts are never turned into numbers to format an exact price. */

/** The listing fields that hold rupees. */
export const MONEY_FIELDS = new Set([
  "asking_price",
  "security_deposit",
  "advance_rent",
  "maintenance_charges",
  "down_payment",
  "total_installment_price",
  "monthly_installment",
]);

const grouped = (whole: string): string => whole.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/**
 * An exact amount from a decimal string: "49000000.00" is "4.9 crore", "6800000" is "68 lakh", "12345678" is
 * "1 crore 23 lakh 45,678" and "85000" is "85,000". Nothing is rounded. Text that is not a plain decimal is returned as it is.
 */
export function pkrWords(value: string): string {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(value);
  if (!match) return value;
  const whole = match[1].replace(/^0+(?=\d)/, "");
  const paise = match[2] ?? "";
  if (/[1-9]/.test(paise)) return `${grouped(whole)}.${paise}`; // a part of a rupee: written in full
  if (whole.length < 6) return grouped(whole);
  const crore = whole.length >= 8;
  const unit = crore ? "crore" : "lakh";
  const head = grouped(whole.slice(0, crore ? -7 : -5));
  let rest = whole.slice(crore ? -7 : -5);
  // At most two decimals of the unit: "3.65 crore".
  if (/^0*$/.test(rest.slice(2))) {
    const decimals = rest.slice(0, 2).replace(/0+$/, "");
    return `${head}${decimals ? `.${decimals}` : ""} ${unit}`;
  }
  const parts = [`${head} ${unit}`];
  if (crore) {
    const lakh = rest.slice(0, 2).replace(/^0/, "");
    if (lakh !== "0") parts.push(`${lakh} lakh`);
    rest = rest.slice(2);
  }
  if (/[1-9]/.test(rest)) parts.push(grouped(rest));
  return parts.join(" ");
}

/** A rounded amount for estimates, forecasts and chart labels: 48286000 is "4.83 crore". */
export function shortPkr(value: number): string {
  const trimmed = (amount: number) => String(Number(amount.toFixed(2)));
  if (value >= 1e7) return `${trimmed(value / 1e7)} crore`;
  if (value >= 1e5) return `${trimmed(value / 1e5)} lakh`;
  return Math.round(value).toLocaleString("en-US");
}
