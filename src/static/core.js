import {
  DATA_VERSIONS,
  GROUP_LETTERS,
  GROUPS,
  KNOCKOUT_TEMPLATES,
  SCORING_MATCH_NOS,
  THIRD_ASSIGNMENT_MATCH_BY_WINNER_GROUP,
  THIRD_ASSIGNMENT_MATCHES,
} from "./data.js";
import { BEST_THIRD_MATRIX } from "./thirdPlaceMatrix.js";

const PROGRESS_POINTS = { R16: 2, QF: 8, SF: 16, FINAL: 25 };
const PATH_POINTS_BY_ROUND = { R32: 3, R16: 5, QF: 7, SF: 10, THIRD_PLACE: 4 };

export const DEFAULT_USERS = [
  { id: "u1", displayName: "XM" },
  { id: "u2", displayName: "DF" },
  { id: "u3", displayName: "GW" },
  { id: "u4", displayName: "LD" },
];

export function createInitialState() {
  const users = structuredClone(DEFAULT_USERS);
  return {
    users,
    drafts: Object.fromEntries(users.map((user) => [user.id, makeDraft(user.id, user.displayName)])),
    lockedPredictions: {},
    predictionVersions: [],
    actualResult: null,
    actualResultVersions: [],
  };
}

export function makeDraft(userId, displayName) {
  return {
    userId,
    displayName,
    groupRankings: cloneRankings(GROUPS),
    thirdPlaceOrder: buildThirdPlaceOrder(GROUPS),
    winnersByMatchNo: {},
  };
}

export function cloneRankings(rankings) {
  return Object.fromEntries(GROUP_LETTERS.map((group) => [group, [...rankings[group]]]));
}

export function buildThirdPlaceOrder(groupRankings) {
  return GROUP_LETTERS.map((group) => ({ group, teamId: groupRankings[group][2] }));
}

export function refreshDraftThirdPlaces(draft) {
  const latest = buildThirdPlaceOrder(draft.groupRankings);
  const byGroup = Object.fromEntries(latest.map((entry) => [entry.group, entry.teamId]));
  const stillOrdered = draft.thirdPlaceOrder
    .filter((entry) => byGroup[entry.group])
    .map((entry) => ({ group: entry.group, teamId: byGroup[entry.group] }));
  const missing = latest.filter((entry) => !stillOrdered.some((existing) => existing.group === entry.group));
  return { ...draft, thirdPlaceOrder: [...stillOrdered, ...missing] };
}

export function getAdvancingThirdGroupsKey(thirdPlaceOrder) {
  return thirdPlaceOrder
    .slice(0, 8)
    .map((entry) => entry.group)
    .sort()
    .join("");
}

export function getThirdAssignment(thirdPlaceOrder) {
  const key = getAdvancingThirdGroupsKey(thirdPlaceOrder);
  const assignment = BEST_THIRD_MATRIX[key];
  if (!assignment) throw new Error(`缺少 ${key} 对应的小组第三矩阵。`);
  return assignment;
}

export function buildFullBracketFromWinners(groupRankings, thirdPlaceOrder, winnersByMatchNo) {
  const thirdAssignment = getThirdAssignment(thirdPlaceOrder);
  const matches = {};

  for (const template of KNOCKOUT_TEMPLATES) {
    const sideA = resolveSlot(template.sideA, groupRankings, thirdAssignment, matches);
    const sideB = resolveSlot(template.sideB, groupRankings, thirdAssignment, matches);
    const winner = winnersByMatchNo[template.matchNo];
    const match = { matchNo: template.matchNo, round: template.round, sideA, sideB };
    if (winner) {
      if (sideA === winner || sideB === winner) {
        match.predictedWinner = winner;
        match.actualWinner = winner;
        match.actualLoser = sideA === winner ? sideB : sideA;
      } else {
        match.predictedWinner = winner;
      }
    }
    matches[template.matchNo] = match;
  }

  const final = matches[104];
  const champion = winnersByMatchNo[104];
  const runnerUp = champion && final ? (final.sideA === champion ? final.sideB : final.sideA) : undefined;
  const thirdPlace = winnersByMatchNo[103];
  return { matches, champion, runnerUp, thirdPlace };
}

export function resolveSlot(slot, groupRankings, thirdAssignment, matches) {
  if (slot.type === "groupWinner") return groupRankings[slot.group]?.[0];
  if (slot.type === "groupRunnerUp") return groupRankings[slot.group]?.[1];
  if (slot.type === "thirdAssignment") {
    const matchNo = THIRD_ASSIGNMENT_MATCH_BY_WINNER_GROUP[slot.winnerGroup];
    return groupRankings[thirdAssignment[matchNo]]?.[2];
  }
  const source = matches[slot.matchNo];
  const winner = source?.predictedWinner ?? source?.actualWinner;
  if (!source || !winner) return undefined;
  if (slot.type === "winnerOf") return winner;
  if (source.sideA === winner) return source.sideB;
  if (source.sideB === winner) return source.sideA;
  return undefined;
}

export function clearDownstreamWinners(winnersByMatchNo, matchNo) {
  const next = { ...winnersByMatchNo };
  for (const downstream of getDownstreamMatchNos(matchNo)) delete next[downstream];
  return next;
}

export function getDownstreamMatchNos(matchNo) {
  const dependents = new Set();
  let changed = true;
  while (changed) {
    changed = false;
    for (const template of KNOCKOUT_TEMPLATES) {
      const refs = [template.sideA, template.sideB].filter((slot) => slot.type === "winnerOf" || slot.type === "loserOf").map((slot) => slot.matchNo);
      if (refs.some((ref) => ref === matchNo || dependents.has(ref)) && !dependents.has(template.matchNo)) {
        dependents.add(template.matchNo);
        changed = true;
      }
    }
  }
  return [...dependents].sort((a, b) => a - b);
}

export function validateMatrixCompleteness() {
  const errors = [];
  const keys = Object.keys(BEST_THIRD_MATRIX);
  if (keys.length !== 495) errors.push(`小组第三矩阵共有 ${keys.length} 行，应为 495 行。`);
  for (const [key, assignment] of Object.entries(BEST_THIRD_MATRIX)) {
    if (!/^[A-L]{8}$/.test(key)) errors.push(`小组第三矩阵键 ${key} 无效。`);
    if (key !== [...key].sort().join("")) errors.push(`小组第三矩阵键 ${key} 必须排序。`);
    for (const matchNo of THIRD_ASSIGNMENT_MATCHES) if (!assignment[matchNo]) errors.push(`${key} 缺少 M${matchNo} 分配。`);
  }
  return errors;
}

export function validateGroupRankings(groupRankings) {
  const errors = [];
  for (const group of GROUP_LETTERS) {
    const ranking = groupRankings[group];
    const expected = GROUPS[group];
    if (!ranking || ranking.length !== 4) {
      errors.push(`小组 ${group} 必须正好包含 4 支球队。`);
      continue;
    }
    const unique = new Set(ranking);
    if (unique.size !== 4) errors.push(`小组 ${group} 有重复球队。`);
    if (!expected.every((teamId) => unique.has(teamId))) errors.push(`小组 ${group} 必须包含 ${expected.join(", ")}。`);
  }
  return errors;
}

export function validateThirdPlaceOrder(groupRankings, thirdPlaceOrder) {
  const errors = [];
  if (thirdPlaceOrder.length !== 12) errors.push("小组第三顺序必须包含 12 支球队。");
  const groups = new Set();
  const teams = new Set();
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
  if (key.length === 8 && !BEST_THIRD_MATRIX[key]) errors.push(`缺少 ${key} 对应的小组第三矩阵。`);
  return errors;
}

export function validateDraftForLock(draft) {
  const errors = [...validateGroupRankings(draft.groupRankings), ...validateThirdPlaceOrder(draft.groupRankings, draft.thirdPlaceOrder)];
  if (errors.length) return errors;
  const bracket = buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, draft.winnersByMatchNo);
  for (const matchNo of SCORING_MATCH_NOS) {
    const winner = draft.winnersByMatchNo[matchNo];
    const match = bracket.matches[matchNo];
    if (!winner) errors.push(`M${matchNo} 缺少预测胜者。`);
    if (winner && winner !== match.sideA && winner !== match.sideB) errors.push(`M${matchNo}: ${winner} 不在 ${match.sideA ?? "TBD"} / ${match.sideB ?? "TBD"} 中。`);
  }
  return errors;
}

export function lockPrediction(draft, existingVersion = 0) {
  const submittedAt = new Date().toISOString();
  const thirdAssignment = getThirdAssignment(draft.thirdPlaceOrder);
  const resolvedBracketSnapshot = buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, draft.winnersByMatchNo);
  const base = {
    id: createId("prediction"),
    userId: draft.userId,
    displayName: draft.displayName,
    submittedAt,
    lockedAt: submittedAt,
    groupRankings: cloneRankings(draft.groupRankings),
    thirdPlaceOrder: draft.thirdPlaceOrder.map((entry) => ({ ...entry })),
    winnersByMatchNo: { ...draft.winnersByMatchNo },
    advancingThirdGroupsKey: getAdvancingThirdGroupsKey(draft.thirdPlaceOrder),
    thirdAssignment,
    resolvedBracketSnapshot,
    version: existingVersion + 1,
    ...DATA_VERSIONS,
  };
  const prediction = { ...base, predictionHash: stableHash({ ...base, id: undefined, submittedAt: undefined, lockedAt: undefined, version: undefined }) };
  return {
    prediction,
    version: { id: createId("prediction_version"), predictionId: prediction.id, userId: prediction.userId, version: prediction.version, snapshot: prediction, createdAt: submittedAt },
  };
}

export function saveActualResult(input) {
  const createdAt = new Date().toISOString();
  const thirdAssignment = getThirdAssignment(input.thirdPlaceOrder);
  const resolvedBracketSnapshot = buildFullBracketFromWinners(input.groupRankings, input.thirdPlaceOrder, input.winnersByMatchNo);
  const base = {
    id: createId("actual"),
    createdAt,
    groupRankings: cloneRankings(input.groupRankings),
    thirdPlaceOrder: input.thirdPlaceOrder.map((entry) => ({ ...entry })),
    winnersByMatchNo: { ...input.winnersByMatchNo },
    advancingThirdGroupsKey: getAdvancingThirdGroupsKey(input.thirdPlaceOrder),
    thirdAssignment,
    resolvedBracketSnapshot,
    version: (input.previousVersion ?? 0) + 1,
    correctionReason: input.correctionReason || "",
    ...DATA_VERSIONS,
  };
  const actual = { ...base, resultHash: stableHash({ ...base, id: undefined, createdAt: undefined, version: undefined }) };
  return {
    actual,
    version: { id: createId("actual_version"), actualResultId: actual.id, version: actual.version, snapshot: actual, createdAt, correctionReason: input.correctionReason || "" },
  };
}

export function validateActualResult(actual) {
  const errors = [...validateGroupRankings(actual.groupRankings), ...validateThirdPlaceOrder(actual.groupRankings, actual.thirdPlaceOrder)];
  const bracket = buildFullBracketFromWinners(actual.groupRankings, actual.thirdPlaceOrder, actual.winnersByMatchNo);
  for (const [matchNo, winner] of Object.entries(actual.winnersByMatchNo)) {
    const match = bracket.matches[matchNo];
    if (!match) errors.push(`M${matchNo} 不是已知比赛。`);
    else if (winner !== match.sideA && winner !== match.sideB) errors.push(`M${matchNo}: ${winner} 不在 ${match.sideA ?? "TBD"} / ${match.sideB ?? "TBD"} 中。`);
  }
  return errors;
}

export function scoreTeamRank(predRank, actualRank) {
  const diff = Math.abs(predRank - actualRank);
  if (diff === 0) return 5;
  if (diff === 1) return 1;
  return 0;
}

export function calculateFinalScore(prediction, actual) {
  const events = [...scoreGroupStageEvents(prediction, actual), ...scoreKnockoutEvents(prediction, actual)];
  const sum = (ruleIds) => events.filter((event) => ruleIds.includes(event.ruleId)).reduce((total, event) => total + event.points, 0);
  const teamRankScore = sum(["GROUP_TEAM_RANK"]);
  const topTwoIdentityScore = sum(["GROUP_TOP_TWO_IDENTITY"]);
  const groupWinnerBonusScore = sum(["GROUP_WINNER"]);
  const bestThirdScore = sum(["BEST_THIRD_QUALIFIED", "BEST_THIRD_ELIMINATED", "BEST_THIRD_BEST", "BEST_THIRD_WORST_ADVANCING"]);
  const progressScore = sum(["KO_PROGRESS_R16", "KO_PROGRESS_QF", "KO_PROGRESS_SF", "KO_PROGRESS_FINAL", "KO_CHAMPION", "KO_RUNNER_UP", "KO_THIRD_PLACE"]);
  const pathPositionScore = sum(["KO_PATH_POSITION"]);
  const groupTotal = teamRankScore + topTwoIdentityScore + groupWinnerBonusScore + bestThirdScore;
  const knockoutTotal = progressScore + pathPositionScore;
  const invariants = [];
  if (groupTotal > 500) invariants.push(`小组赛分数超过 500: ${groupTotal}`);
  if (knockoutTotal > 500) invariants.push(`淘汰赛分数超过 500: ${knockoutTotal}`);
  return {
    userId: prediction.userId,
    displayName: prediction.displayName,
    groupStageScore: { total: groupTotal, teamRankScore, topTwoIdentityScore, groupWinnerBonusScore, bestThirdScore },
    knockoutOriginalScore: { total: knockoutTotal, progressScore, pathPositionScore },
    bonusScore: { total: 0 },
    finalScore: groupTotal + knockoutTotal,
    events,
    invariants,
  };
}

export function scoreGroupStageEvents(prediction, actual) {
  const events = [];
  for (const group of GROUP_LETTERS) {
    for (const teamId of prediction.groupRankings[group]) {
      const predRank = prediction.groupRankings[group].indexOf(teamId) + 1;
      const actualRank = actual.groupRankings[group].indexOf(teamId) + 1;
      const points = actualRank > 0 ? scoreTeamRank(predRank, actualRank) : 0;
      events.push(scoreEvent(prediction, actual, "GROUP", "GROUP_TEAM_RANK", `${group}:${teamId}:rank`, points, 5, `${teamId} 预测为第 ${predRank} 名，实际为${actualRank ? `第 ${actualRank} 名` : "缺失"}，小组 ${group}。`));
    }
    const predTop2 = new Set(prediction.groupRankings[group].slice(0, 2));
    const actualTop2 = new Set(actual.groupRankings[group].slice(0, 2));
    for (const teamId of predTop2) {
      const hit = actualTop2.has(teamId);
      events.push(scoreEvent(prediction, actual, "GROUP", "GROUP_TOP_TWO_IDENTITY", `${group}:${teamId}:top2`, hit ? 3 : 0, 3, `${teamId} ${hit ? "实际进入" : "没有进入"}小组 ${group} 前二。`));
    }
    const predictedWinner = prediction.groupRankings[group][0];
    const actualWinner = actual.groupRankings[group][0];
    events.push(scoreEvent(prediction, actual, "GROUP", "GROUP_WINNER", `${group}:winner`, predictedWinner === actualWinner ? 4 : 0, 4, `小组 ${group} 第一预测为 ${predictedWinner}，实际为 ${actualWinner}。`));
  }
  const predQualified = new Set(prediction.thirdPlaceOrder.slice(0, 8).map((entry) => entry.teamId));
  const actualQualified = new Set(actual.thirdPlaceOrder.slice(0, 8).map((entry) => entry.teamId));
  const predEliminated = new Set(prediction.thirdPlaceOrder.slice(8).map((entry) => entry.teamId));
  const actualEliminated = new Set(actual.thirdPlaceOrder.slice(8).map((entry) => entry.teamId));
  for (const teamId of predQualified) events.push(scoreEvent(prediction, actual, "GROUP", "BEST_THIRD_QUALIFIED", `third:${teamId}:qualified`, actualQualified.has(teamId) ? 10 : 0, 10, `${teamId} 被预测为晋级的小组第三，实际${actualQualified.has(teamId) ? "晋级" : "没有晋级"}。`));
  for (const teamId of predEliminated) events.push(scoreEvent(prediction, actual, "GROUP", "BEST_THIRD_ELIMINATED", `third:${teamId}:eliminated`, actualEliminated.has(teamId) ? 5 : 0, 5, `${teamId} 被预测为淘汰的小组第三，实际${actualEliminated.has(teamId) ? "被淘汰" : "晋级"}。`));
  const predBestThird = prediction.thirdPlaceOrder[0]?.teamId;
  const actualBestThird = actual.thirdPlaceOrder[0]?.teamId;
  events.push(scoreEvent(prediction, actual, "GROUP", "BEST_THIRD_BEST", "third:best", predBestThird === actualBestThird ? 20 : 0, 20, `最好的小组第三预测为 ${predBestThird}，实际为 ${actualBestThird}。`));
  const predWorstAdvancingThird = prediction.thirdPlaceOrder[7]?.teamId;
  const actualWorstAdvancingThird = actual.thirdPlaceOrder[7]?.teamId;
  events.push(scoreEvent(prediction, actual, "GROUP", "BEST_THIRD_WORST_ADVANCING", "third:worst-advancing", predWorstAdvancingThird === actualWorstAdvancingThird ? 20 : 0, 20, `最后一个晋级的小组第三预测为 ${predWorstAdvancingThird}，实际为 ${actualWorstAdvancingThird}。`));
  return events;
}

export function scoreKnockoutEvents(prediction, actual) {
  const events = [];
  const predStages = deriveStageSets(prediction.resolvedBracketSnapshot);
  const actualStages = deriveStageSets(actual.resolvedBracketSnapshot);
  for (const stage of ["R16", "QF", "SF", "FINAL"]) {
    for (const teamId of predStages[stage]) {
      const hit = actualStages[stage].has(teamId);
      events.push(scoreEvent(prediction, actual, "KNOCKOUT", `KO_PROGRESS_${stage}`, `${stage}:${teamId}`, hit ? PROGRESS_POINTS[stage] : 0, PROGRESS_POINTS[stage], `${teamId} 被预测进入 ${stage}，实际${hit ? "达成" : "没有达成"}。`));
    }
  }
  events.push(scoreEvent(prediction, actual, "KNOCKOUT", "KO_CHAMPION", "champion", predStages.CHAMPION === actualStages.CHAMPION ? 75 : 0, 75, `冠军预测为 ${predStages.CHAMPION}，实际为 ${actualStages.CHAMPION}。`));
  events.push(scoreEvent(prediction, actual, "KNOCKOUT", "KO_RUNNER_UP", "runnerUp", predStages.RUNNER_UP === actualStages.RUNNER_UP ? 35 : 0, 35, `亚军预测为 ${predStages.RUNNER_UP}，实际为 ${actualStages.RUNNER_UP}。`));
  events.push(scoreEvent(prediction, actual, "KNOCKOUT", "KO_THIRD_PLACE", "thirdPlace", predStages.THIRD_PLACE === actualStages.THIRD_PLACE ? 40 : 0, 40, `季军预测为 ${predStages.THIRD_PLACE}，实际为 ${actualStages.THIRD_PLACE}。`));
  for (const predMatch of Object.values(prediction.resolvedBracketSnapshot.matches)) {
    if (!PATH_POINTS_BY_ROUND[predMatch.round]) continue;
    const actualMatch = actual.resolvedBracketSnapshot.matches[predMatch.matchNo];
    const actualWinner = actualMatch?.actualWinner ?? actualMatch?.predictedWinner;
    const hit = predMatch.predictedWinner && predMatch.predictedWinner === actualWinner;
    events.push(scoreEvent(prediction, actual, "KNOCKOUT", "KO_PATH_POSITION", `M${predMatch.matchNo}`, hit ? PATH_POINTS_BY_ROUND[predMatch.round] : 0, PATH_POINTS_BY_ROUND[predMatch.round], `M${predMatch.matchNo} 胜者预测为 ${predMatch.predictedWinner}，实际为 ${actualWinner ?? "缺失"}。`));
  }
  return events;
}

export function deriveStageSets(bracket) {
  const winners = (matchNos) => new Set(matchNos.map((matchNo) => bracket.matches[matchNo]?.predictedWinner ?? bracket.matches[matchNo]?.actualWinner).filter(Boolean));
  const champion = bracket.matches[104]?.predictedWinner ?? bracket.matches[104]?.actualWinner ?? bracket.champion;
  const final = bracket.matches[104];
  const runnerUp = bracket.runnerUp ?? (champion && final ? (final.sideA === champion ? final.sideB : final.sideA) : undefined);
  const thirdPlace = bracket.matches[103]?.predictedWinner ?? bracket.matches[103]?.actualWinner ?? bracket.thirdPlace;
  return {
    R16: winners(range(73, 88)),
    QF: winners(range(89, 96)),
    SF: winners(range(97, 100)),
    FINAL: winners([101, 102]),
    CHAMPION: champion,
    RUNNER_UP: runnerUp,
    THIRD_PLACE: thirdPlace,
  };
}

export function buildLeaderboard(predictions, actual) {
  if (!actual) return [];
  return predictions
    .map((prediction) => calculateFinalScore(prediction, actual))
    .sort((a, b) => b.finalScore - a.finalScore || b.knockoutOriginalScore.total - a.knockoutOriginalScore.total || a.displayName.localeCompare(b.displayName));
}

export function fillBracketByAlwaysPickingSideA(draft) {
  const winners = {};
  for (const matchNo of SCORING_MATCH_NOS) {
    const bracket = buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, winners);
    winners[matchNo] = bracket.matches[matchNo].sideA;
  }
  return winners;
}

function scoreEvent(prediction, actual, category, ruleId, subject, points, maxPoints, explanation) {
  return {
    id: [prediction.userId, category, ruleId, subject].join(":"),
    userId: prediction.userId,
    category,
    ruleId,
    subject,
    sourceRef: { predictionId: prediction.id, actualResultId: actual.id },
    inputs: {},
    points,
    maxPoints,
    outcome: points > 0 ? "AWARDED" : "MISSED",
    formula: ruleId,
    explanation,
  };
}

function range(start, end) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function createId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function stableStringify(value) {
  if (value === undefined) return "undefined";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  return `{${Object.entries(value)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`)
    .join(",")}}`;
}

export function stableHash(value) {
  const input = stableStringify(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}
