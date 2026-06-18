import { GROUP_LETTERS, GROUPS, TEAM_BY_ID } from "@/data/teams";
import { SCORING_MATCH_NOS, THIRD_ASSIGNMENT_MATCHES } from "@/data/bracket";
import { BEST_THIRD_MATRIX } from "@/data/thirdPlaceMatrix";
import { buildFullBracketFromWinners, getAdvancingThirdGroupsKey, validateWinnerForMatch } from "@/lib/bracket";
import type { ActualResult, GroupLetter, GroupRankings, Prediction, PredictionDraft, ThirdPlaceEntry } from "@/types/tournament";

export function validateGroupRankings(groupRankings: GroupRankings): string[] {
  const errors: string[] = [];

  for (const group of GROUP_LETTERS) {
    const ranking = groupRankings[group];
    const expected = GROUPS[group];
    if (!ranking || ranking.length !== 4) {
      errors.push(`Group ${group} must contain exactly 4 teams.`);
      continue;
    }

    const unique = new Set(ranking);
    if (unique.size !== 4) errors.push(`Group ${group} contains duplicate teams.`);

    const sameTeams = expected.every((teamId) => unique.has(teamId));
    if (!sameTeams) errors.push(`Group ${group} must contain ${expected.join(", ")}.`);

    for (const teamId of ranking) {
      if (!TEAM_BY_ID[teamId]) errors.push(`Unknown team code ${teamId} in Group ${group}.`);
    }
  }

  return errors;
}

export function validateThirdPlaceOrder(groupRankings: GroupRankings, thirdPlaceOrder: ThirdPlaceEntry[]): string[] {
  const errors: string[] = [];

  if (thirdPlaceOrder.length !== 12) errors.push("Third-place order must contain 12 teams.");

  const groups = new Set<GroupLetter>();
  const teams = new Set<string>();
  for (const entry of thirdPlaceOrder) {
    if (groups.has(entry.group)) errors.push(`Third-place order duplicates Group ${entry.group}.`);
    if (teams.has(entry.teamId)) errors.push(`Third-place order duplicates ${entry.teamId}.`);
    groups.add(entry.group);
    teams.add(entry.teamId);

    if (groupRankings[entry.group]?.[2] !== entry.teamId) {
      errors.push(`Third-place entry ${entry.group}/${entry.teamId} does not match that group's predicted third-place team.`);
    }
  }

  const key = getAdvancingThirdGroupsKey(thirdPlaceOrder);
  if (key.length === 8 && !BEST_THIRD_MATRIX[key]) {
    errors.push(`Missing third-place matrix for ${key}.`);
  }

  return errors;
}

export function validateMatrixCompleteness(): string[] {
  const errors: string[] = [];
  const keys = Object.keys(BEST_THIRD_MATRIX);
  if (keys.length !== 495) errors.push(`BEST_THIRD_MATRIX has ${keys.length} rows, expected 495.`);

  for (const [key, assignment] of Object.entries(BEST_THIRD_MATRIX)) {
    if (!/^[A-L]{8}$/.test(key)) errors.push(`Invalid third-place matrix key ${key}.`);
    if (key !== [...key].sort().join("")) errors.push(`Third-place matrix key ${key} must be sorted.`);
    for (const matchNo of THIRD_ASSIGNMENT_MATCHES) {
      if (!assignment[matchNo]) errors.push(`Third-place matrix ${key} missing assignment for M${matchNo}.`);
    }
  }

  return errors;
}

export function validateDraftForLock(draft: PredictionDraft): string[] {
  const errors = [
    ...validateGroupRankings(draft.groupRankings),
    ...validateThirdPlaceOrder(draft.groupRankings, draft.thirdPlaceOrder),
  ];
  if (errors.length) return errors;

  const snapshot = buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, draft.winnersByMatchNo);
  for (const matchNo of SCORING_MATCH_NOS) {
    const match = snapshot.matches[matchNo];
    const winner = draft.winnersByMatchNo[matchNo];
    if (!winner) errors.push(`M${matchNo} is missing a predicted winner.`);
    const winnerError = validateWinnerForMatch(match, winner);
    if (winnerError) errors.push(winnerError);
  }

  return errors;
}

export function validateActualResult(actual: ActualResult): string[] {
  const errors = [
    ...validateGroupRankings(actual.groupRankings),
    ...validateThirdPlaceOrder(actual.groupRankings, actual.thirdPlaceOrder),
  ];
  const snapshot = buildFullBracketFromWinners(actual.groupRankings, actual.thirdPlaceOrder, actual.winnersByMatchNo);

  for (const [matchNoString, winner] of Object.entries(actual.winnersByMatchNo)) {
    const matchNo = Number(matchNoString);
    const match = snapshot.matches[matchNo];
    if (!match) {
      errors.push(`M${matchNo} is not a known knockout match.`);
      continue;
    }
    const winnerError = validateWinnerForMatch(match, winner);
    if (winnerError) errors.push(winnerError);
  }

  return errors;
}

export function cloneGroupRankings(groupRankings: GroupRankings): GroupRankings {
  return Object.fromEntries(GROUP_LETTERS.map((group) => [group, [...groupRankings[group]]])) as GroupRankings;
}

export function predictionIsLocked(prediction?: Prediction): boolean {
  return Boolean(prediction?.lockedAt);
}
