import { formatRupees } from "@/lib/money";

export const rupees = formatRupees;

const monthsFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });

/** Rounds coverage down, so 2.97 months never reads as a met 3-month target. */
export function formatMonths(months: number): string {
  const floored = Math.floor(months * 10 + 1e-9) / 10;
  const text = monthsFormat.format(floored);
  return `${text} ${floored === 1 ? "month" : "months"}`;
}

/** Rounds down, so 39.6% never reads as having reached a 40% limit. */
export function percent(ratio: number): string {
  return `${Math.floor(ratio * 100 + 1e-9)}%`;
}
