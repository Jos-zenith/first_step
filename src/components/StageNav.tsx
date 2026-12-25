"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppState } from "@/components/useAppState";
import { STAGES, stageStatus } from "@/lib/journey";

export function StageNav() {
  const pathname = usePathname();
  const { loaded, state } = useAppState();
  const currentIndex = STAGES.findIndex(
    (stage) => pathname === stage.href || pathname.startsWith(`${stage.href}/`),
  );
  if (currentIndex < 0) return null;
  const done = loaded ? stageStatus(state) : null;

  return (
    <nav className="stage-nav" aria-label="Your six steps">
      <ol>
        {STAGES.map((stage, index) => {
          const isDone = done?.[stage.id] ?? false;
          return (
            <li key={stage.id} className={isDone ? "is-done" : undefined}>
              <Link href={stage.href} aria-current={index === currentIndex ? "page" : undefined}>
                <span className="stage-mark" aria-hidden="true">
                  {isDone ? "✓" : index + 1}
                </span>
                <span className="stage-name">{stage.label}</span>
                {isDone ? <span className="sr-only"> (done)</span> : null}
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="stage-current" aria-hidden="true">
        Step {currentIndex + 1} of {STAGES.length}: {STAGES[currentIndex].label}
      </p>
    </nav>
  );
}
