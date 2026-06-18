import { DATA_VERSIONS } from "@/data/versions";
import { buildFullBracketFromWinners, buildThirdPlaceOrder, getAdvancingThirdGroupsKey, getThirdAssignment } from "@/lib/bracket";
import { createId, stableHash } from "@/lib/hash";
import { cloneGroupRankings } from "@/lib/validation";
import type {
  ActualResult,
  ActualResultVersion,
  GroupRankings,
  Prediction,
  PredictionDraft,
  PredictionVersion,
  ThirdPlaceEntry,
} from "@/types/tournament";

export function makeDraft(userId: string, displayName: string, groupRankings: GroupRankings): PredictionDraft {
  return {
    userId,
    displayName,
    groupRankings: cloneGroupRankings(groupRankings),
    thirdPlaceOrder: buildThirdPlaceOrder(groupRankings),
    winnersByMatchNo: {},
  };
}

export function refreshDraftThirdPlaces(draft: PredictionDraft): PredictionDraft {
  const latest = buildThirdPlaceOrder(draft.groupRankings);
  const latestByGroup = new Map(latest.map((entry) => [entry.group, entry.teamId]));
  const stillValid = draft.thirdPlaceOrder
    .filter((entry) => latestByGroup.has(entry.group))
    .map((entry) => ({ group: entry.group, teamId: latestByGroup.get(entry.group)! }));
  const missing = latest.filter((entry) => !stillValid.some((existing) => existing.group === entry.group));

  return {
    ...draft,
    thirdPlaceOrder: [...stillValid, ...missing],
  };
}

export function lockPrediction(draft: PredictionDraft, existingVersion = 0): { prediction: Prediction; version: PredictionVersion } {
  const submittedAt = new Date().toISOString();
  const thirdAssignment = getThirdAssignment(draft.thirdPlaceOrder);
  const resolvedBracketSnapshot = buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, draft.winnersByMatchNo);
  const predictionBase = {
    id: createId("prediction"),
    userId: draft.userId,
    displayName: draft.displayName,
    submittedAt,
    lockedAt: submittedAt,
    groupRankings: cloneGroupRankings(draft.groupRankings),
    thirdPlaceOrder: draft.thirdPlaceOrder.map((entry) => ({ ...entry })),
    winnersByMatchNo: { ...draft.winnersByMatchNo },
    advancingThirdGroupsKey: getAdvancingThirdGroupsKey(draft.thirdPlaceOrder),
    thirdAssignment,
    resolvedBracketSnapshot,
    version: existingVersion + 1,
    ...DATA_VERSIONS,
  };

  const prediction: Prediction = {
    ...predictionBase,
    predictionHash: stableHash(predictionBase),
  };

  return {
    prediction,
    version: {
      id: createId("prediction_version"),
      predictionId: prediction.id,
      userId: prediction.userId,
      version: prediction.version,
      snapshot: prediction,
      createdAt: submittedAt,
    },
  };
}

export function saveActualResult(input: {
  groupRankings: GroupRankings;
  thirdPlaceOrder: ThirdPlaceEntry[];
  winnersByMatchNo: Record<number, string>;
  previousVersion?: number;
  correctionReason?: string;
}): { actual: ActualResult; version: ActualResultVersion } {
  const createdAt = new Date().toISOString();
  const thirdAssignment = getThirdAssignment(input.thirdPlaceOrder);
  const resolvedBracketSnapshot = buildFullBracketFromWinners(input.groupRankings, input.thirdPlaceOrder, input.winnersByMatchNo);
  const actualBase = {
    id: createId("actual"),
    createdAt,
    groupRankings: cloneGroupRankings(input.groupRankings),
    thirdPlaceOrder: input.thirdPlaceOrder.map((entry) => ({ ...entry })),
    winnersByMatchNo: { ...input.winnersByMatchNo },
    advancingThirdGroupsKey: getAdvancingThirdGroupsKey(input.thirdPlaceOrder),
    thirdAssignment,
    resolvedBracketSnapshot,
    version: (input.previousVersion ?? 0) + 1,
    correctionReason: input.correctionReason,
    ...DATA_VERSIONS,
  };

  const actual: ActualResult = {
    ...actualBase,
    resultHash: stableHash(actualBase),
  };

  return {
    actual,
    version: {
      id: createId("actual_version"),
      actualResultId: actual.id,
      version: actual.version,
      snapshot: actual,
      createdAt,
      correctionReason: input.correctionReason,
    },
  };
}
