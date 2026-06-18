export type GroupLetter =
  | "A"
  | "B"
  | "C"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L";

export type Round = "R32" | "R16" | "QF" | "SF" | "THIRD_PLACE" | "FINAL";

export type Team = {
  id: string;
  displayCode: string;
  name: string;
  group: GroupLetter;
  aliases?: string[];
};

export type SlotRef =
  | { type: "groupWinner"; group: GroupLetter }
  | { type: "groupRunnerUp"; group: GroupLetter }
  | { type: "thirdAssignment"; winnerGroup: ThirdAssignmentWinnerGroup }
  | { type: "winnerOf"; matchNo: MatchNo }
  | { type: "loserOf"; matchNo: MatchNo };

export type MatchNo =
  | 73
  | 74
  | 75
  | 76
  | 77
  | 78
  | 79
  | 80
  | 81
  | 82
  | 83
  | 84
  | 85
  | 86
  | 87
  | 88
  | 89
  | 90
  | 91
  | 92
  | 93
  | 94
  | 95
  | 96
  | 97
  | 98
  | 99
  | 100
  | 101
  | 102
  | 103
  | 104;

export type ThirdAssignmentWinnerGroup = "A" | "B" | "D" | "E" | "G" | "I" | "K" | "L";

export type ThirdAssignmentMatchNo = 74 | 77 | 79 | 80 | 81 | 82 | 85 | 87;

export type MatchTemplate = {
  matchNo: MatchNo;
  round: Round;
  sideA: SlotRef;
  sideB: SlotRef;
};

export type ResolvedMatch = {
  matchNo: MatchNo;
  round: Round;
  sideA?: string;
  sideB?: string;
  predictedWinner?: string;
  actualWinner?: string;
  actualLoser?: string;
};

export type GroupRankings = Record<GroupLetter, string[]>;

export type ThirdPlaceEntry = {
  group: GroupLetter;
  teamId: string;
};

export type ThirdAssignment = Record<ThirdAssignmentMatchNo, GroupLetter>;

export type ThirdPlaceMatrix = Record<string, ThirdAssignment>;

export type BracketSnapshot = {
  matches: Record<number, ResolvedMatch>;
  champion?: string;
  runnerUp?: string;
  thirdPlace?: string;
};

export type RulesetVersions = {
  rulesetVersion: string;
  teamsVersion: string;
  bracketTemplateVersion: string;
  thirdPlaceMatrixVersion: string;
};

export type Prediction = RulesetVersions & {
  id: string;
  userId: string;
  displayName: string;
  submittedAt: string;
  lockedAt: string | null;
  groupRankings: GroupRankings;
  thirdPlaceOrder: ThirdPlaceEntry[];
  winnersByMatchNo: Record<number, string>;
  advancingThirdGroupsKey: string;
  thirdAssignment: ThirdAssignment;
  resolvedBracketSnapshot: BracketSnapshot;
  predictionHash: string;
  version: number;
};

export type PredictionDraft = {
  userId: string;
  displayName: string;
  groupRankings: GroupRankings;
  thirdPlaceOrder: ThirdPlaceEntry[];
  winnersByMatchNo: Record<number, string>;
};

export type PredictionVersion = {
  id: string;
  predictionId: string;
  userId: string;
  version: number;
  snapshot: Prediction;
  createdAt: string;
};

export type ActualResult = RulesetVersions & {
  id: string;
  createdAt: string;
  groupRankings: GroupRankings;
  thirdPlaceOrder: ThirdPlaceEntry[];
  winnersByMatchNo: Record<number, string>;
  advancingThirdGroupsKey: string;
  thirdAssignment: ThirdAssignment;
  resolvedBracketSnapshot: BracketSnapshot;
  resultHash: string;
  version: number;
  correctionReason?: string;
};

export type ActualResultVersion = {
  id: string;
  actualResultId: string;
  version: number;
  snapshot: ActualResult;
  createdAt: string;
  correctionReason?: string;
};

export type User = {
  id: string;
  displayName: string;
};

export type ScoreCategory = "GROUP" | "KNOCKOUT" | "BONUS" | "REPICK";

export type ScoreOutcome = "AWARDED" | "MISSED" | "DEDUCTED" | "SKIPPED";

export type ScoreEvent = {
  id: string;
  userId: string;
  category: ScoreCategory;
  ruleId: string;
  subject: string;
  sourceRef: {
    predictionId: string;
    actualResultId: string;
    matchNo?: number;
    group?: GroupLetter;
    teamId?: string;
  };
  inputs: Record<string, unknown>;
  points: number;
  maxPoints: number;
  predicted?: unknown;
  actual?: unknown;
  outcome: ScoreOutcome;
  formula: string;
  explanation: string;
};

export type ScoreBreakdown = {
  userId: string;
  displayName: string;
  groupStageScore: {
    total: number;
    teamRankScore: number;
    topTwoIdentityScore: number;
    groupWinnerBonusScore: number;
    bestThirdScore: number;
  };
  knockoutOriginalScore: {
    total: number;
    progressScore: number;
    pathPositionScore: number;
  };
  bonusScore: { total: 0 };
  finalScore: number;
  events: ScoreEvent[];
  invariants: string[];
};

export type AppState = {
  users: User[];
  drafts: Record<string, PredictionDraft>;
  lockedPredictions: Record<string, Prediction>;
  predictionVersions: PredictionVersion[];
  actualResult?: ActualResult;
  actualResultVersions: ActualResultVersion[];
};
