import type { MatchNo, MatchTemplate, ThirdAssignmentWinnerGroup } from "@/types/tournament";

export const THIRD_MATRIX_COLUMN_ORDER: ThirdAssignmentWinnerGroup[] = ["A", "B", "D", "E", "G", "I", "K", "L"];

export const THIRD_ASSIGNMENT_MATCH_BY_WINNER_GROUP: Record<ThirdAssignmentWinnerGroup, MatchNo> = {
  A: 79,
  B: 85,
  D: 81,
  E: 74,
  G: 82,
  I: 77,
  K: 87,
  L: 80,
};

export const THIRD_ASSIGNMENT_MATCHES = [74, 77, 79, 80, 81, 82, 85, 87] as const;

export const R32_BASE_MATCHES: MatchTemplate[] = [
  { matchNo: 73, round: "R32", sideA: { type: "groupRunnerUp", group: "A" }, sideB: { type: "groupRunnerUp", group: "B" } },
  { matchNo: 74, round: "R32", sideA: { type: "groupWinner", group: "E" }, sideB: { type: "thirdAssignment", winnerGroup: "E" } },
  { matchNo: 75, round: "R32", sideA: { type: "groupWinner", group: "F" }, sideB: { type: "groupRunnerUp", group: "C" } },
  { matchNo: 76, round: "R32", sideA: { type: "groupWinner", group: "C" }, sideB: { type: "groupRunnerUp", group: "F" } },
  { matchNo: 77, round: "R32", sideA: { type: "groupWinner", group: "I" }, sideB: { type: "thirdAssignment", winnerGroup: "I" } },
  { matchNo: 78, round: "R32", sideA: { type: "groupRunnerUp", group: "E" }, sideB: { type: "groupRunnerUp", group: "I" } },
  { matchNo: 79, round: "R32", sideA: { type: "groupWinner", group: "A" }, sideB: { type: "thirdAssignment", winnerGroup: "A" } },
  { matchNo: 80, round: "R32", sideA: { type: "groupWinner", group: "L" }, sideB: { type: "thirdAssignment", winnerGroup: "L" } },
  { matchNo: 81, round: "R32", sideA: { type: "groupWinner", group: "D" }, sideB: { type: "thirdAssignment", winnerGroup: "D" } },
  { matchNo: 82, round: "R32", sideA: { type: "groupWinner", group: "G" }, sideB: { type: "thirdAssignment", winnerGroup: "G" } },
  { matchNo: 83, round: "R32", sideA: { type: "groupRunnerUp", group: "K" }, sideB: { type: "groupRunnerUp", group: "L" } },
  { matchNo: 84, round: "R32", sideA: { type: "groupWinner", group: "H" }, sideB: { type: "groupRunnerUp", group: "J" } },
  { matchNo: 85, round: "R32", sideA: { type: "groupWinner", group: "B" }, sideB: { type: "thirdAssignment", winnerGroup: "B" } },
  { matchNo: 86, round: "R32", sideA: { type: "groupWinner", group: "J" }, sideB: { type: "groupRunnerUp", group: "H" } },
  { matchNo: 87, round: "R32", sideA: { type: "groupWinner", group: "K" }, sideB: { type: "thirdAssignment", winnerGroup: "K" } },
  { matchNo: 88, round: "R32", sideA: { type: "groupRunnerUp", group: "D" }, sideB: { type: "groupRunnerUp", group: "G" } },
];

export const R16_MATCHES: MatchTemplate[] = [
  { matchNo: 89, round: "R16", sideA: { type: "winnerOf", matchNo: 74 }, sideB: { type: "winnerOf", matchNo: 77 } },
  { matchNo: 90, round: "R16", sideA: { type: "winnerOf", matchNo: 73 }, sideB: { type: "winnerOf", matchNo: 75 } },
  { matchNo: 91, round: "R16", sideA: { type: "winnerOf", matchNo: 76 }, sideB: { type: "winnerOf", matchNo: 78 } },
  { matchNo: 92, round: "R16", sideA: { type: "winnerOf", matchNo: 79 }, sideB: { type: "winnerOf", matchNo: 80 } },
  { matchNo: 93, round: "R16", sideA: { type: "winnerOf", matchNo: 83 }, sideB: { type: "winnerOf", matchNo: 84 } },
  { matchNo: 94, round: "R16", sideA: { type: "winnerOf", matchNo: 81 }, sideB: { type: "winnerOf", matchNo: 82 } },
  { matchNo: 95, round: "R16", sideA: { type: "winnerOf", matchNo: 86 }, sideB: { type: "winnerOf", matchNo: 88 } },
  { matchNo: 96, round: "R16", sideA: { type: "winnerOf", matchNo: 85 }, sideB: { type: "winnerOf", matchNo: 87 } },
];

export const QF_MATCHES: MatchTemplate[] = [
  { matchNo: 97, round: "QF", sideA: { type: "winnerOf", matchNo: 89 }, sideB: { type: "winnerOf", matchNo: 90 } },
  { matchNo: 98, round: "QF", sideA: { type: "winnerOf", matchNo: 93 }, sideB: { type: "winnerOf", matchNo: 94 } },
  { matchNo: 99, round: "QF", sideA: { type: "winnerOf", matchNo: 91 }, sideB: { type: "winnerOf", matchNo: 92 } },
  { matchNo: 100, round: "QF", sideA: { type: "winnerOf", matchNo: 95 }, sideB: { type: "winnerOf", matchNo: 96 } },
];

export const SF_MATCHES: MatchTemplate[] = [
  { matchNo: 101, round: "SF", sideA: { type: "winnerOf", matchNo: 97 }, sideB: { type: "winnerOf", matchNo: 98 } },
  { matchNo: 102, round: "SF", sideA: { type: "winnerOf", matchNo: 99 }, sideB: { type: "winnerOf", matchNo: 100 } },
];

export const THIRD_PLACE_MATCH: MatchTemplate = {
  matchNo: 103,
  round: "THIRD_PLACE",
  sideA: { type: "loserOf", matchNo: 101 },
  sideB: { type: "loserOf", matchNo: 102 },
};

export const FINAL_MATCH: MatchTemplate = {
  matchNo: 104,
  round: "FINAL",
  sideA: { type: "winnerOf", matchNo: 101 },
  sideB: { type: "winnerOf", matchNo: 102 },
};

export const KNOCKOUT_TEMPLATES: MatchTemplate[] = [
  ...R32_BASE_MATCHES,
  ...R16_MATCHES,
  ...QF_MATCHES,
  ...SF_MATCHES,
  THIRD_PLACE_MATCH,
  FINAL_MATCH,
];

export const SCORING_MATCH_NOS = KNOCKOUT_TEMPLATES.filter((match) => match.matchNo !== 103).map((match) => match.matchNo);
