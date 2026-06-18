import { GROUP_LETTERS } from "@/data/teams";
import { deriveStageSets } from "@/lib/bracket";
import type { ActualResult, GroupLetter, Prediction, ScoreBreakdown, ScoreEvent } from "@/types/tournament";

const PROGRESS_POINTS = {
  R16: 2,
  QF: 8,
  SF: 16,
  FINAL: 25,
} as const;

const PATH_POINTS_BY_ROUND = {
  R32: 3,
  R16: 5,
  QF: 7,
  SF: 10,
  THIRD_PLACE: 4,
} as const;

type ScoreStage = keyof typeof PROGRESS_POINTS;

export function scoreTeamRank(predRank: number, actualRank: number): number {
  const diff = Math.abs(predRank - actualRank);
  if (diff === 0) return 5;
  if (diff === 1) return 1;
  return 0;
}

export function calculateFinalScore(prediction: Prediction, actual: ActualResult): ScoreBreakdown {
  const events = [
    ...scoreGroupStageEvents(prediction, actual),
    ...scoreKnockoutOriginalEvents(prediction, actual),
  ];

  const sum = (ruleIds: string[]) => events.filter((event) => ruleIds.includes(event.ruleId)).reduce((total, event) => total + event.points, 0);
  const teamRankScore = sum(["GROUP_TEAM_RANK"]);
  const topTwoIdentityScore = sum(["GROUP_TOP_TWO_IDENTITY"]);
  const groupWinnerBonusScore = sum(["GROUP_WINNER"]);
  const bestThirdScore = sum(["BEST_THIRD_QUALIFIED", "BEST_THIRD_ELIMINATED", "BEST_THIRD_BEST", "BEST_THIRD_WORST_ADVANCING"]);
  const progressScore = sum(["KO_PROGRESS_R16", "KO_PROGRESS_QF", "KO_PROGRESS_SF", "KO_PROGRESS_FINAL", "KO_CHAMPION", "KO_RUNNER_UP", "KO_THIRD_PLACE"]);
  const pathPositionScore = sum(["KO_PATH_POSITION"]);

  const groupTotal = teamRankScore + topTwoIdentityScore + groupWinnerBonusScore + bestThirdScore;
  const knockoutTotal = progressScore + pathPositionScore;
  const invariants: string[] = [];

  if (groupTotal > 500) invariants.push(`小组赛分数超过 500: ${groupTotal}`);
  if (knockoutTotal > 500) invariants.push(`淘汰赛分数超过 500: ${knockoutTotal}`);
  if (events.filter((event) => event.category === "GROUP").reduce((total, event) => total + event.points, 0) !== groupTotal) {
    invariants.push("小组赛计分事件合计与小组赛总分不一致。");
  }
  if (events.filter((event) => event.category === "KNOCKOUT").reduce((total, event) => total + event.points, 0) !== knockoutTotal) {
    invariants.push("淘汰赛计分事件合计与淘汰赛总分不一致。");
  }

  return {
    userId: prediction.userId,
    displayName: prediction.displayName,
    groupStageScore: {
      total: groupTotal,
      teamRankScore,
      topTwoIdentityScore,
      groupWinnerBonusScore,
      bestThirdScore,
    },
    knockoutOriginalScore: {
      total: knockoutTotal,
      progressScore,
      pathPositionScore,
    },
    bonusScore: { total: 0 },
    finalScore: groupTotal + knockoutTotal,
    events,
    invariants,
  };
}

export function scoreGroupStageEvents(prediction: Prediction, actual: ActualResult): ScoreEvent[] {
  const events: ScoreEvent[] = [];

  for (const group of GROUP_LETTERS) {
    for (const teamId of prediction.groupRankings[group]) {
      const predRank = prediction.groupRankings[group].indexOf(teamId) + 1;
      const actualRank = actual.groupRankings[group].indexOf(teamId) + 1;
      const points = actualRank > 0 ? scoreTeamRank(predRank, actualRank) : 0;
      events.push(makeEvent(prediction, actual, {
        category: "GROUP",
        ruleId: "GROUP_TEAM_RANK",
        subject: `${group}:${teamId}:rank`,
        group,
        teamId,
        points,
        maxPoints: 5,
        predicted: predRank,
        actual: actualRank || "缺失",
        formula: "排名完全正确 = 5；相差一名 = 1；其他 = 0",
        explanation: `${teamId} 预测为第 ${predRank} 名，实际为${actualRank ? `第 ${actualRank} 名` : "缺失"}，小组 ${group}。`,
      }));
    }

    const predTop2 = new Set(prediction.groupRankings[group].slice(0, 2));
    const actualTop2 = new Set(actual.groupRankings[group].slice(0, 2));
    for (const teamId of predTop2) {
      const hit = actualTop2.has(teamId);
      events.push(makeEvent(prediction, actual, {
        category: "GROUP",
        ruleId: "GROUP_TOP_TWO_IDENTITY",
        subject: `${group}:${teamId}:top2`,
        group,
        teamId,
        points: hit ? 3 : 0,
        maxPoints: 3,
        predicted: [...predTop2],
        actual: [...actualTop2],
        formula: "预测的前二球队实际进入小组前二 = 3",
        explanation: `${teamId} ${hit ? "实际进入" : "没有进入"}小组 ${group} 前二。`,
      }));
    }

    const predictedWinner = prediction.groupRankings[group][0];
    const actualWinner = actual.groupRankings[group][0];
    events.push(makeEvent(prediction, actual, {
      category: "GROUP",
      ruleId: "GROUP_WINNER",
      subject: `${group}:winner`,
      group,
      teamId: predictedWinner,
      points: predictedWinner === actualWinner ? 4 : 0,
      maxPoints: 4,
      predicted: predictedWinner,
      actual: actualWinner,
      formula: "小组第一完全正确 = 4",
      explanation: `小组 ${group} 第一预测为 ${predictedWinner}，实际为 ${actualWinner}。`,
    }));
  }

  const predQualified = new Set(prediction.thirdPlaceOrder.slice(0, 8).map((entry) => entry.teamId));
  const actualQualified = new Set(actual.thirdPlaceOrder.slice(0, 8).map((entry) => entry.teamId));
  const predEliminated = new Set(prediction.thirdPlaceOrder.slice(8).map((entry) => entry.teamId));
  const actualEliminated = new Set(actual.thirdPlaceOrder.slice(8).map((entry) => entry.teamId));

  for (const teamId of predQualified) {
    const hit = actualQualified.has(teamId);
    events.push(makeEvent(prediction, actual, {
      category: "GROUP",
      ruleId: "BEST_THIRD_QUALIFIED",
      subject: `third:${teamId}:qualified`,
      teamId,
      points: hit ? 10 : 0,
      maxPoints: 10,
      predicted: "晋级",
      actual: hit ? "晋级" : "未晋级",
      formula: "预测晋级的小组第三实际晋级 = 10",
      explanation: `${teamId} 被预测为晋级的小组第三，实际${hit ? "晋级" : "没有晋级"}。`,
    }));
  }

  for (const teamId of predEliminated) {
    const hit = actualEliminated.has(teamId);
    events.push(makeEvent(prediction, actual, {
      category: "GROUP",
      ruleId: "BEST_THIRD_ELIMINATED",
      subject: `third:${teamId}:eliminated`,
      teamId,
      points: hit ? 5 : 0,
      maxPoints: 5,
      predicted: "淘汰",
      actual: hit ? "淘汰" : "晋级",
      formula: "预测淘汰的小组第三实际淘汰 = 5",
      explanation: `${teamId} 被预测为淘汰的小组第三，实际${hit ? "被淘汰" : "晋级"}。`,
    }));
  }

  const predBestThird = prediction.thirdPlaceOrder[0]?.teamId;
  const actualBestThird = actual.thirdPlaceOrder[0]?.teamId;
  events.push(makeEvent(prediction, actual, {
    category: "GROUP",
    ruleId: "BEST_THIRD_BEST",
    subject: "third:best",
    teamId: predBestThird,
    points: predBestThird && predBestThird === actualBestThird ? 20 : 0,
    maxPoints: 20,
    predicted: predBestThird,
    actual: actualBestThird,
    formula: "最好的小组第三完全正确 = 20",
    explanation: `最好的小组第三预测为 ${predBestThird}，实际为 ${actualBestThird}。`,
  }));

  const predWorstAdvancingThird = prediction.thirdPlaceOrder[7]?.teamId;
  const actualWorstAdvancingThird = actual.thirdPlaceOrder[7]?.teamId;
  events.push(makeEvent(prediction, actual, {
    category: "GROUP",
    ruleId: "BEST_THIRD_WORST_ADVANCING",
    subject: "third:worst-advancing",
    teamId: predWorstAdvancingThird,
    points: predWorstAdvancingThird && predWorstAdvancingThird === actualWorstAdvancingThird ? 20 : 0,
    maxPoints: 20,
    predicted: predWorstAdvancingThird,
    actual: actualWorstAdvancingThird,
    formula: "最后一个晋级的小组第三完全正确 = 20",
    explanation: `最后一个晋级的小组第三预测为 ${predWorstAdvancingThird}，实际为 ${actualWorstAdvancingThird}。`,
  }));

  return events;
}

export function scoreKnockoutOriginalEvents(prediction: Prediction, actual: ActualResult): ScoreEvent[] {
  const events: ScoreEvent[] = [];
  const predStages = deriveStageSets(prediction.resolvedBracketSnapshot);
  const actualStages = deriveStageSets(actual.resolvedBracketSnapshot);

  for (const stage of ["R16", "QF", "SF", "FINAL"] as ScoreStage[]) {
    for (const teamId of predStages[stage]) {
      const hit = actualStages[stage].has(teamId);
      events.push(makeEvent(prediction, actual, {
        category: "KNOCKOUT",
        ruleId: `KO_PROGRESS_${stage}`,
        subject: `${stage}:${teamId}`,
        teamId,
        points: hit ? PROGRESS_POINTS[stage] : 0,
        maxPoints: PROGRESS_POINTS[stage],
        predicted: stage,
        actual: hit ? stage : "未达成",
        formula: `预测球队进入 ${stage} 且实际进入 ${stage} = ${PROGRESS_POINTS[stage]}`,
        explanation: `${teamId} 被预测进入 ${stage}，实际${hit ? "达成" : "没有达成"}。`,
      }));
    }
  }

  const championHit = Boolean(predStages.CHAMPION && predStages.CHAMPION === actualStages.CHAMPION);
  events.push(makeEvent(prediction, actual, {
    category: "KNOCKOUT",
    ruleId: "KO_CHAMPION",
    subject: "champion",
    teamId: predStages.CHAMPION,
    points: championHit ? 75 : 0,
    maxPoints: 75,
    predicted: predStages.CHAMPION,
    actual: actualStages.CHAMPION,
    formula: "冠军完全正确 = 75",
    explanation: `冠军预测为 ${predStages.CHAMPION}，实际为 ${actualStages.CHAMPION}。`,
  }));

  const runnerUpHit = Boolean(predStages.RUNNER_UP && predStages.RUNNER_UP === actualStages.RUNNER_UP);
  events.push(makeEvent(prediction, actual, {
    category: "KNOCKOUT",
    ruleId: "KO_RUNNER_UP",
    subject: "runnerUp",
    teamId: predStages.RUNNER_UP,
    points: runnerUpHit ? 35 : 0,
    maxPoints: 35,
    predicted: predStages.RUNNER_UP,
    actual: actualStages.RUNNER_UP,
    formula: "亚军完全正确 = 35",
    explanation: `亚军预测为 ${predStages.RUNNER_UP}，实际为 ${actualStages.RUNNER_UP}。`,
  }));

  const thirdPlaceHit = Boolean(predStages.THIRD_PLACE && predStages.THIRD_PLACE === actualStages.THIRD_PLACE);
  events.push(makeEvent(prediction, actual, {
    category: "KNOCKOUT",
    ruleId: "KO_THIRD_PLACE",
    subject: "thirdPlace",
    teamId: predStages.THIRD_PLACE,
    points: thirdPlaceHit ? 40 : 0,
    maxPoints: 40,
    predicted: predStages.THIRD_PLACE,
    actual: actualStages.THIRD_PLACE,
    formula: "季军完全正确 = 40",
    explanation: `季军预测为 ${predStages.THIRD_PLACE}，实际为 ${actualStages.THIRD_PLACE}。`,
  }));

  for (const predMatch of Object.values(prediction.resolvedBracketSnapshot.matches)) {
    if (!["R32", "R16", "QF", "SF", "THIRD_PLACE"].includes(predMatch.round)) continue;
    const actualMatch = actual.resolvedBracketSnapshot.matches[predMatch.matchNo];
    const predWinner = predMatch.predictedWinner;
    const actualWinner = actualMatch?.actualWinner ?? actualMatch?.predictedWinner;
    const pointsPerHit = PATH_POINTS_BY_ROUND[predMatch.round as keyof typeof PATH_POINTS_BY_ROUND];
    const hit = Boolean(predWinner && actualWinner && predWinner === actualWinner);

    events.push(makeEvent(prediction, actual, {
      category: "KNOCKOUT",
      ruleId: "KO_PATH_POSITION",
      subject: `M${predMatch.matchNo}`,
      matchNo: predMatch.matchNo,
      teamId: predWinner,
      points: hit ? pointsPerHit : 0,
      maxPoints: pointsPerHit,
      predicted: predWinner,
      actual: actualWinner ?? "缺失",
      formula: `对应场次胜者正确 = ${pointsPerHit}`,
      explanation: `M${predMatch.matchNo} 胜者预测为 ${predWinner}，实际为 ${actualWinner ?? "缺失"}。`,
    }));
  }

  return events;
}

function makeEvent(
  prediction: Prediction,
  actual: ActualResult,
  args: Omit<ScoreEvent, "id" | "userId" | "sourceRef" | "outcome" | "inputs"> & {
    matchNo?: number;
    group?: GroupLetter;
    teamId?: string;
  },
): ScoreEvent {
  const outcome = args.points > 0 ? "AWARDED" : "MISSED";

  return {
    id: [prediction.userId, args.category, args.ruleId, args.subject].join(":"),
    userId: prediction.userId,
    category: args.category,
    ruleId: args.ruleId,
    subject: args.subject,
    sourceRef: {
      predictionId: prediction.id,
      actualResultId: actual.id,
      matchNo: args.matchNo,
      group: args.group,
      teamId: args.teamId,
    },
    inputs: {
      predicted: args.predicted,
      actual: args.actual,
    },
    points: args.points,
    maxPoints: args.maxPoints,
    predicted: args.predicted,
    actual: args.actual,
    outcome,
    formula: args.formula,
    explanation: args.explanation,
  };
}

