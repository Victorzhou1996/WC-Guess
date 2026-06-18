import { GROUP_LETTERS } from "@/data/teams";
import { deriveStageSets } from "@/lib/bracket";
import type { ActualResult, GroupLetter, Prediction, ScoreBreakdown, ScoreEvent } from "@/types/tournament";

const PROGRESS_POINTS = {
  R16: 5,
  QF: 10,
  SF: 18,
  FINAL: 30,
} as const;

const PATH_POINTS_BY_ROUND = {
  R32: 2,
  R16: 4,
  QF: 6,
  SF: 10,
} as const;

type ScoreStage = keyof typeof PROGRESS_POINTS;

export function scoreTeamRank(predRank: number, actualRank: number): number {
  const diff = Math.abs(predRank - actualRank);
  if (diff === 0) return 4;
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
  const bestThirdScore = sum(["BEST_THIRD_QUALIFIED", "BEST_THIRD_ELIMINATED", "BEST_THIRD_CUTLINE"]);
  const progressScore = sum(["KO_PROGRESS_R16", "KO_PROGRESS_QF", "KO_PROGRESS_SF", "KO_PROGRESS_FINAL", "KO_CHAMPION", "KO_RUNNER_UP"]);
  const pathPositionScore = sum(["KO_PATH_POSITION"]);

  const groupTotal = teamRankScore + topTwoIdentityScore + groupWinnerBonusScore + bestThirdScore;
  const knockoutTotal = progressScore + pathPositionScore;
  const invariants: string[] = [];

  if (groupTotal > 400) invariants.push(`groupStageScore exceeds 400: ${groupTotal}`);
  if (knockoutTotal > 500) invariants.push(`knockoutOriginalScore exceeds 500: ${knockoutTotal}`);
  if (events.filter((event) => event.category === "GROUP").reduce((total, event) => total + event.points, 0) !== groupTotal) {
    invariants.push("GROUP event sum does not match groupStageScore.total");
  }
  if (events.filter((event) => event.category === "KNOCKOUT").reduce((total, event) => total + event.points, 0) !== knockoutTotal) {
    invariants.push("KNOCKOUT event sum does not match knockoutOriginalScore.total");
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
        maxPoints: 4,
        predicted: predRank,
        actual: actualRank || "missing",
        formula: "exact rank = 4; off by one = 1; otherwise = 0",
        explanation: `${teamId} predicted ${rankLabel(predRank)}, actual ${actualRank ? rankLabel(actualRank) : "missing"} in Group ${group}.`,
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
        points: hit ? 4 : 0,
        maxPoints: 4,
        predicted: [...predTop2],
        actual: [...actualTop2],
        formula: "predicted top-two team in actual top two = 4",
        explanation: `${teamId} ${hit ? "finished" : "did not finish"} in the actual Group ${group} top two.`,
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
      formula: "exact group winner = 4",
      explanation: `Group ${group} winner predicted ${predictedWinner}; actual winner ${actualWinner}.`,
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
      points: hit ? 5 : 0,
      maxPoints: 5,
      predicted: "qualified",
      actual: hit ? "qualified" : "not qualified",
      formula: "predicted advancing third-place team actually advances = 5",
      explanation: `${teamId} was predicted as an advancing third-place team and ${hit ? "advanced" : "did not advance"}.`,
    }));
  }

  for (const teamId of predEliminated) {
    const hit = actualEliminated.has(teamId);
    events.push(makeEvent(prediction, actual, {
      category: "GROUP",
      ruleId: "BEST_THIRD_ELIMINATED",
      subject: `third:${teamId}:eliminated`,
      teamId,
      points: hit ? 3 : 0,
      maxPoints: 3,
      predicted: "eliminated",
      actual: hit ? "eliminated" : "qualified",
      formula: "predicted eliminated third-place team is actually eliminated = 3",
      explanation: `${teamId} was predicted as an eliminated third-place team and ${hit ? "was eliminated" : "advanced"}.`,
    }));
  }

  const predCutline = prediction.thirdPlaceOrder[7]?.teamId;
  const actualCutline = actual.thirdPlaceOrder[7]?.teamId;
  events.push(makeEvent(prediction, actual, {
    category: "GROUP",
    ruleId: "BEST_THIRD_CUTLINE",
    subject: "third:cutline",
    teamId: predCutline,
    points: predCutline && predCutline === actualCutline ? 12 : 0,
    maxPoints: 12,
    predicted: predCutline,
    actual: actualCutline,
    formula: "exact 8th-best third-place team = 12",
    explanation: `Cutline third-place team predicted ${predCutline}; actual ${actualCutline}.`,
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
        actual: hit ? stage : "not reached",
        formula: `predicted team reaches ${stage} and actually reaches ${stage} = ${PROGRESS_POINTS[stage]}`,
        explanation: `${teamId} was predicted to reach ${stage} and ${hit ? "did" : "did not"}.`,
      }));
    }
  }

  const championHit = Boolean(predStages.CHAMPION && predStages.CHAMPION === actualStages.CHAMPION);
  events.push(makeEvent(prediction, actual, {
    category: "KNOCKOUT",
    ruleId: "KO_CHAMPION",
    subject: "champion",
    teamId: predStages.CHAMPION,
    points: championHit ? 70 : 0,
    maxPoints: 70,
    predicted: predStages.CHAMPION,
    actual: actualStages.CHAMPION,
    formula: "exact champion = 70",
    explanation: `Champion predicted ${predStages.CHAMPION}; actual ${actualStages.CHAMPION}.`,
  }));

  const runnerUpHit = Boolean(predStages.RUNNER_UP && predStages.RUNNER_UP === actualStages.RUNNER_UP);
  events.push(makeEvent(prediction, actual, {
    category: "KNOCKOUT",
    ruleId: "KO_RUNNER_UP",
    subject: "runnerUp",
    teamId: predStages.RUNNER_UP,
    points: runnerUpHit ? 30 : 0,
    maxPoints: 30,
    predicted: predStages.RUNNER_UP,
    actual: actualStages.RUNNER_UP,
    formula: "exact runner-up = 30",
    explanation: `Runner-up predicted ${predStages.RUNNER_UP}; actual ${actualStages.RUNNER_UP}.`,
  }));

  for (const predMatch of Object.values(prediction.resolvedBracketSnapshot.matches)) {
    if (!["R32", "R16", "QF", "SF"].includes(predMatch.round)) continue;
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
      actual: actualWinner ?? "missing",
      formula: `correct winner in exact ${predMatch.round} match position = ${pointsPerHit}`,
      explanation: `M${predMatch.matchNo} predicted winner ${predWinner}; actual winner ${actualWinner ?? "missing"}.`,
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

function rankLabel(rank: number): string {
  if (rank === 1) return "1st";
  if (rank === 2) return "2nd";
  if (rank === 3) return "3rd";
  return `${rank}th`;
}
