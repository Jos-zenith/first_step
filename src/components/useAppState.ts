"use client";

import { useEffect, useSyncExternalStore } from "react";
import { assessState } from "@/lib/assessment";
import { recordEvent, type PrototypeEventName } from "@/lib/events";
import { getClientSnapshot, getServerSnapshot, subscribeStore, updateState } from "@/lib/storage";
import type { VisitedStage } from "@/types";

export function useAppState() {
  const snapshot = useSyncExternalStore(subscribeStore, getClientSnapshot, getServerSnapshot);
  return { ...snapshot, update: updateState };
}

/** Marks a stage as seen, but only once there are real numbers to show on it. */
export function useMarkVisited(stage: VisitedStage, event?: PrototypeEventName) {
  const { loaded, state } = useAppState();
  const ready = loaded && assessState(state) !== null;
  const seen = state.visited[stage];
  useEffect(() => {
    if (!ready) return;
    if (event) recordEvent(event);
    if (!seen) {
      updateState((current) => ({ ...current, visited: { ...current.visited, [stage]: true } }));
    }
  }, [ready, seen, stage, event]);
}
