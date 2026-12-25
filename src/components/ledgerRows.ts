import { formatRupees } from "@/lib/money";
import type { LedgerRow } from "@/components/Ledger";
import type { Assessment } from "@/engine/types";

const BUCKET_NOTES: Record<string, string> = {
  "starter-buffer": "Comes before anything else.",
  "high-interest-debt": "Costly debt is cleared before investing.",
  "emergency-fund": "Until it reaches your target.",
  unassigned: "Not treated as money to invest yet.",
};

/** Builds the month's statement from engine output, from income down to what is free to invest. */
export function statementRows({ metrics, allocation }: Assessment): LedgerRow[] {
  const rows: LedgerRow[] = [
    {
      id: "income",
      label: "Money coming in",
      amount: metrics.planningIncome,
      note:
        metrics.incomeAdjustment === "none"
          ? undefined
          : `Planned on a lean month, not your ${formatRupees(metrics.typicalIncome)} average.`,
      kind: "income",
    },
    { id: "essential", label: "Essential expenses", amount: metrics.essentialExpenses, kind: "deduction" },
    { id: "other", label: "Other spending", amount: metrics.discretionaryExpenses, kind: "deduction" },
    { id: "debt", label: "Loan and card repayments", amount: metrics.debtPayments, kind: "deduction" },
  ];

  if (metrics.netCashFlow < 0) {
    rows.push({ id: "surplus", label: "Short each month", amount: -metrics.netCashFlow, kind: "negative" });
  } else {
    rows.push({ id: "surplus", label: "Monthly surplus", amount: metrics.netCashFlow, kind: "subtotal" });
  }

  if (metrics.netCashFlow > 0) {
    const committed = (id: string, label: string, amount: number, note: string) => {
      if (amount > 0) rows.push({ id, label, amount, note, kind: "deduction" });
    };
    const left = metrics.netCashFlow;
    const setAside = Math.min(left, metrics.monthlySetAside);
    committed("set-aside", "Saving for coming expenses", setAside, "Needed before they fall due.");
    committed("sip", "Investments already running", Math.min(left - setAside, metrics.monthlyInvesting), "Your existing SIPs.");
    committed("margin", "Safety margin", metrics.safetyMargin, "For months that cost more than planned.");
    for (const bucket of allocation.buckets) {
      if (bucket.id === "explore") continue;
      committed(bucket.id, bucket.label, bucket.amount, BUCKET_NOTES[bucket.id] ?? "");
    }
  }

  rows.push({
    id: "investable",
    label: "Free to invest",
    amount: allocation.investable,
    note: allocation.investable > 0 ? "An upper limit, not a target." : "₹0 is a valid answer this month.",
    kind: "result",
  });
  return rows;
}

export function statementScale({ metrics }: Assessment): number {
  return Math.max(metrics.planningIncome, metrics.totalOutflow);
}
