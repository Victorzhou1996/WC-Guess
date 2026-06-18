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
      errors.push(`小组 ${group} 必须正好包含 4 支球队。`);
      continue;
    }

    const unique = new Set(ranking);
    if (unique.size !== 4) errors.push(`小组 ${group} 有重复球队。`);

    const sameTeams = expected.every((teamId) => unique.has(teamId));
    if (!sameTeams) errors.push(`小组 ${group} 必须包含 ${expected.join(", ")}。`);

    for (const teamId of ranking) {
      if (!TEAM_BY_ID[teamId]) errors.push(`小组 ${group} 中有未知球队代码 ${teamId}。`);
    }
  }

  return errors;
}

export function validateThirdPlaceOrder(groupRankings: GroupRankings, thirdPlaceOrder: ThirdPlaceEntry[]): string[] {
  const errors: string[] = [];

  if (thirdPlaceOrder.length !== 12) errors.push("小组第三顺序必须包含 12 支球队。");

  const groups = new Set<GroupLetter>();
  const teams = new Set<string>();
  for (const entry of thirdPlaceOrder) {
    if (groups.has(entry.group)) errors.push(`小组第三顺序重复了小组 ${entry.group}。`);
    if (teams.has(entry.teamId)) errors.push(`小组第三顺序重复了 ${entry.teamId}。`);
    groups.add(entry.group);
    teams.add(entry.teamId);

    if (groupRankings[entry.group]?.[2] !== entry.teamId) {
      errors.push(`小组第三条目 ${entry.group}/${entry.teamId} 与该组当前第三名不一致。`);
    }
  }

  const key = getAdvancingThirdGroupsKey(thirdPlaceOrder);
  if (key.length === 8 && !BEST_THIRD_MATRIX[key]) {
    errors.push(`缺少 ${key} 对应的小组第三矩阵。`);
  }

  return errors;
}

export function validateMatrixCompleteness(): string[] {
  const errors: string[] = [];
  const keys = Object.keys(BEST_THIRD_MATRIX);
  if (keys.length !== 495) errors.push(`小组第三矩阵共有 ${keys.length} 行，应为 495 行。`);

  for (const [key, assignment] of Object.entries(BEST_THIRD_MATRIX)) {
    if (!/^[A-L]{8}$/.test(key)) errors.push(`小组第三矩阵键 ${key} 无效。`);
    if (key !== [...key].sort().join("")) errors.push(`小组第三矩阵键 ${key} 必须排序。`);
    for (const matchNo of THIRD_ASSIGNMENT_MATCHES) {
      if (!assignment[matchNo]) errors.push(`小组第三矩阵 ${key} 缺少 M${matchNo} 分配。`);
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
    if (!winner) errors.push(`M${matchNo} 缺少预测胜者。`);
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
      errors.push(`M${matchNo} 不是已知淘汰赛。`);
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
