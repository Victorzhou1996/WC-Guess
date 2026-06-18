"use client";

import { GROUPS } from "@/data/teams";
import { makeDraft } from "@/lib/predictions";
import type { AppState } from "@/types/tournament";

const STORAGE_KEY = "world-cup-2026-predictor-state-v1";

export const DEFAULT_USERS = [
  { id: "u1", displayName: "XM" },
  { id: "u2", displayName: "DF" },
  { id: "u3", displayName: "GW" },
  { id: "u4", displayName: "LD" },
];

const LEGACY_DEFAULT_DISPLAY_NAMES: Record<string, string> = {
  u1: "Player 1",
  u2: "Player 2",
  u3: "Player 3",
  u4: "Player 4",
};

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
    const merged = {
      ...createInitialState(),
      ...parsed,
      drafts: { ...createInitialState().drafts, ...parsed.drafts },
      lockedPredictions: parsed.lockedPredictions ?? {},
      predictionVersions: parsed.predictionVersions ?? [],
      actualResultVersions: parsed.actualResultVersions ?? [],
    };
    return migrateDefaultDisplayNames(merged);
  } catch {
    return createInitialState();
  }
}

function migrateDefaultDisplayNames(state: AppState): AppState {
  const defaultNameById = Object.fromEntries(DEFAULT_USERS.map((user) => [user.id, user.displayName]));
  const shouldMigrate = (id: string, displayName?: string) => !displayName || displayName === LEGACY_DEFAULT_DISPLAY_NAMES[id];
  const nextName = (id: string, displayName: string) => (shouldMigrate(id, displayName) ? defaultNameById[id] ?? displayName : displayName);
  const users = state.users.map((user) => ({ ...user, displayName: nextName(user.id, user.displayName) }));
  const drafts = Object.fromEntries(
    Object.entries(state.drafts).map(([id, draft]) => [id, { ...draft, displayName: nextName(id, draft.displayName) }]),
  );
  const lockedPredictions = Object.fromEntries(
    Object.entries(state.lockedPredictions).map(([id, prediction]) => [id, { ...prediction, displayName: nextName(id, prediction.displayName) }]),
  );

  return {
    ...state,
    users,
    drafts: drafts as AppState["drafts"],
    lockedPredictions: lockedPredictions as AppState["lockedPredictions"],
  };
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
    throw new Error("这不是兼容的世界杯预测导出文件。");
  }
  return parsed.state as AppState;
}
