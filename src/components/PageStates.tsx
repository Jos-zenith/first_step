import Link from "next/link";
import { incompleteSections, type ProfileSection } from "@/engine/validation";
import type { AppState } from "@/types";

const SECTION_NAMES: Record<ProfileSection, string> = {
  income: "income",
  spending: "monthly spending",
  debts: "loans and cards",
  savings: "savings and upcoming expenses",
};

export function LoadingState() {
  return (
    <div className="page" aria-busy="true">
      <p className="sr-only" role="status">
        Loading your saved answers
      </p>
      <div className="skeleton" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

/** Shown when a stage cannot be calculated yet. It says exactly what is missing. */
export function NeedsNumbers({ title, state }: { title: string; state: AppState }) {
  const missing = incompleteSections(state.profile);
  return (
    <div className="page">
      <div className="page-head">
        <h1>{title}</h1>
        <p className="lede">
          This step is worked out from your numbers, and some are still missing. Nothing is
          guessed or filled in for you.
        </p>
      </div>
      <div className="panel">
        <p>Still needed: {missing.map((section) => SECTION_NAMES[section]).join(", ")}.</p>
        <div className="actions">
          <Link className="btn btn-primary" href="/understand">
            Add my numbers
          </Link>
          <Link className="btn btn-quiet" href="/#demos">
            Open a demo instead
          </Link>
        </div>
      </div>
    </div>
  );
}
