"use client";

import { GROUPS } from "@/data/teams";
import { makeDraft } from "@/lib/predictions";
import type { AppState } from "@/types/tournament";

const STORAGE_KEY = "world-cup-2026-predictor-state-v1";

export const DEFAULT_USERS = [
  { id: "u1", displayName: "Player 1" },
  { id: "u2", displayName: "Player 2" },
  { id: "u3", displayName: "Player 3" },
  { id: "u4", displayName: "Player 4" },
];

export function createInitialState(): AppState {
  const users = DEFAULT_USERS;
  const drafts = Object.fromEntries(users.map((user) => [user.id, makeDraft(user.id, user.displayName, GROUPS)]));

  return {
    users,
    drafts,
    lockedPredictions: {},
    predictionVersions: [],
    actualResultVersions: [],
  };
}

export function loadState(): AppState {
  if (typeof window === "undefined") return createInitialState();

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return createInitialState();

  try {
    const parsed = JSON.parse(raw) as AppState;
    return {
      ...createInitialState(),
      ...parsed,
      drafts: { ...createInitialState().drafts, ...parsed.drafts },
      lockedPredictions: parsed.lockedPredictions ?? {},
      predictionVersions: parsed.predictionVersions ?? [],
      actualResultVersions: parsed.actualResultVersions ?? [],
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function exportState(state: AppState): string {
  return JSON.stringify(
    {
      app: "world-cup-2026-predictor",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}

export function importState(raw: string): AppState {
  const parsed = JSON.parse(raw);
  if (parsed.app !== "world-cup-2026-predictor" || parsed.schemaVersion !== 1) {
    throw new Error("This is not a compatible World Cup Predictor export.");
  }
  return parsed.state as AppState;
}
