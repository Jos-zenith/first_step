"use client";

import type { RiskProfile } from "@/types";
import { ExplainToggle } from "@/components/ExplainToggle";
import { riskLevelLabel } from "@/lib/risk";

export function RiskExplanation({ profile }: { profile: RiskProfile }) {
  return (
    <div className="stack">
      <p>
        Your comfort with ups and downs: <strong>{riskLevelLabel(profile.level)}</strong>
      </p>
      <p className="hint">This is how a fall might feel to you. It is not whether your finances could absorb one.</p>
      <ExplainToggle label="Why am I seeing this?">
        <p>{profile.summary}</p>
        <ul className="bullets">
          {profile.factors.map((factor) => (
            <li key={factor.questionId}>
              <p>
                <strong>{factor.prompt}</strong>
              </p>
              <p>{factor.answerLabel}</p>
              <p className="hint">
                Counted as {factor.points} out of {factor.maxPoints} toward that comfort level in this prototype.
              </p>
            </li>
          ))}
        </ul>
      </ExplainToggle>
    </div>
  );
}
