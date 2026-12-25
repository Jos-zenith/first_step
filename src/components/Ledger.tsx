import { formatRupees } from "@/lib/money";

export interface LedgerRow {
  id: string;
  label: string;
  amount: number;
  note?: string;
  /** income and subtotal rows start at zero; deduction rows step down from the running total. */
  kind: "income" | "deduction" | "subtotal" | "result" | "negative";
}

/**
 * A waterfall read top to bottom: each deduction bar begins where the previous one ended,
 * so the last bar is what is truly left.
 */
/** Where each bar starts and how wide it is, as percentages of the scale. */
function barsFor(rows: LedgerRow[], scale: number) {
  const percent = (value: number) => (scale > 0 ? Math.min(100, (value / scale) * 100) : 0);
  let running = 0;
  return rows.map((row) => {
    const size = Math.abs(row.amount);
    let start = 0;
    if (row.kind === "deduction") {
      start = Math.max(0, running - size);
      running = start;
    } else if (row.kind === "income" || row.kind === "subtotal") {
      running = size;
    }
    return { left: percent(start), width: percent(size) };
  });
}

export function Ledger({ rows, scale }: { rows: LedgerRow[]; scale: number }) {
  const bars = barsFor(rows, scale);

  return (
    <ol className="ledger">
      {rows.map((row, index) => (
        <li key={row.id} className={`ledger-row ledger-${row.kind}`} data-row={row.id}>
          <span className="ledger-label">
            {row.label}
            {row.note ? <span className="ledger-note">{row.note}</span> : null}
          </span>
          <span className="ledger-amount">
            {row.kind === "deduction" && row.amount > 0 ? "− " : ""}
            {formatRupees(row.amount)}
          </span>
          <span className="ledger-bar" aria-hidden="true">
            <span style={{ left: `${bars[index].left}%`, width: `${bars[index].width}%` }} />
          </span>
        </li>
      ))}
    </ol>
  );
}
