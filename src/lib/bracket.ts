import { FINAL_MATCH, KNOCKOUT_TEMPLATES, R32_BASE_MATCHES, SCORING_MATCH_NOS, THIRD_ASSIGNMENT_MATCH_BY_WINNER_GROUP } from "@/data/bracket";
import { BEST_THIRD_MATRIX } from "@/data/thirdPlaceMatrix";
import type {
  BracketSnapshot,
  GroupLetter,
  GroupRankings,
  MatchNo,
  MatchTemplate,
  ResolvedMatch,
  Round,
  SlotRef,
  ThirdAssignment,
  ThirdPlaceEntry,
} from "@/types/tournament";

type StageSets = {
  R16: Set<string>;
  QF: Set<string>;
  SF: Set<string>;
  FINAL: Set<string>;
  CHAMPION?: string;
  RUNNER_UP?: string;
  THIRD_PLACE?: string;
};

export function buildThirdPlaceOrder(groupRankings: GroupRankings): ThirdPlaceEntry[] {
  return (Object.keys(groupRankings).sort() as GroupLetter[]).map((group) => ({
    group,
    teamId: groupRankings[group][2],
  }));
}

export function getAdvancingThirdGroupsKey(thirdPlaceOrder: ThirdPlaceEntry[]): string {
  return thirdPlaceOrder
    .slice(0, 8)
    .map((entry) => entry.group)
    .sort()
    .join("");
}

export function getThirdAssignment(thirdPlaceOrder: ThirdPlaceEntry[]): ThirdAssignment {
  const key = getAdvancingThirdGroupsKey(thirdPlaceOrder);
  const assignment = BEST_THIRD_MATRIX[key];

  if (!assignment) {
    throw new Error(`缺少 ${key} 对应的小组第三矩阵。`);
  }

  return assignment;
}

export function buildRoundOf32(groupRankings: GroupRankings, thirdPlaceOrder: ThirdPlaceEntry[]): ResolvedMatch[] {
  const thirdAssignment = getThirdAssignment(thirdPlaceOrder);

  return R32_BASE_MATCHES.map((match) => ({
    matchNo: match.matchNo,
    round: match.round,
    sideA: resolveSlot(match.sideA, groupRankings, thirdAssignment, {}),
    sideB: resolveSlot(match.sideB, groupRankings, thirdAssignment, {}),
  }));
}

export function buildFullBracketFromWinners(
  groupRankings: GroupRankings,
  thirdPlaceOrder: ThirdPlaceEntry[],
  winnersByMatchNo: Record<number, string>,
): BracketSnapshot {
  const thirdAssignment = getThirdAssignment(thirdPlaceOrder);
  const matches: Record<number, ResolvedMatch> = {};

  for (const template of KNOCKOUT_TEMPLATES) {
    const sideA = resolveSlot(template.sideA, groupRankings, thirdAssignment, matches);
    const sideB = resolveSlot(template.sideB, groupRankings, thirdAssignment, matches);
    const winner = winnersByMatchNo[template.matchNo];
    const resolved: ResolvedMatch = {
      matchNo: template.matchNo,
      round: template.round,
      sideA,
      sideB,
    };

    if (winner) {
      if (sideA === winner || sideB === winner) {
        resolved.predictedWinner = winner;
        resolved.actualWinner = winner;
        resolved.actualLoser = sideA === winner ? sideB : sideA;
      } else {
        resolved.predictedWinner = winner;
      }
    }

    matches[template.matchNo] = resolved;
  }

  const final = matches[FINAL_MATCH.matchNo];
  const champion = winnersByMatchNo[104];
  const runnerUp = champion && final ? (final.sideA === champion ? final.sideB : final.sideA) : undefined;
  const thirdPlace = winnersByMatchNo[103];

  return { matches, champion, runnerUp, thirdPlace };
}

export function resolveSlot(
  slot: SlotRef,
  groupRankings: GroupRankings,
  thirdAssignment: ThirdAssignment,
  resolvedMatches: Record<number, ResolvedMatch>,
): string | undefined {
  if (slot.type === "groupWinner") return groupRankings[slot.group]?.[0];
  if (slot.type === "groupRunnerUp") return groupRankings[slot.group]?.[1];

  if (slot.type === "thirdAssignment") {
    const matchNo = THIRD_ASSIGNMENT_MATCH_BY_WINNER_GROUP[slot.winnerGroup];
    const thirdGroup = thirdAssignment[matchNo as keyof ThirdAssignment];
    if (!thirdGroup) throw new Error(`Missing third assignment for match ${matchNo}`);
    return groupRankings[thirdGroup]?.[2];
  }

  const sourceMatch = resolvedMatches[slot.matchNo];
  if (!sourceMatch) return undefined;

  const winner = sourceMatch.predictedWinner ?? sourceMatch.actualWinner;
  if (slot.type === "winnerOf") return winner;
  if (!winner) return undefined;

  if (sourceMatch.sideA === winner) return sourceMatch.sideB;
  if (sourceMatch.sideB === winner) return sourceMatch.sideA;
  return undefined;
}

export function deriveStageSets(bracket: BracketSnapshot): StageSets {
  const winners = (matchNos: number[]) =>
    new Set(
      matchNos
        .map((matchNo) => bracket.matches[matchNo]?.predictedWinner ?? bracket.matches[matchNo]?.actualWinner)
        .filter((teamId): teamId is string => Boolean(teamId)),
    );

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

export function isBracketComplete(snapshot: BracketSnapshot): boolean {
  return SCORING_MATCH_NOS.every((matchNo) => {
    const match = snapshot.matches[matchNo];
    const winner = match?.predictedWinner ?? match?.actualWinner;
    return Boolean(match?.sideA && match?.sideB && winner && (winner === match.sideA || winner === match.sideB));
  });
}

export function matchesByRound(snapshot: BracketSnapshot, round: Round): ResolvedMatch[] {
  return Object.values(snapshot.matches)
    .filter((match) => match.round === round)
    .sort((a, b) => a.matchNo - b.matchNo);
}

export function getDownstreamMatchNos(matchNo: number): number[] {
  const dependents = new Set<number>();
  let changed = true;

  while (changed) {
    changed = false;
    for (const template of KNOCKOUT_TEMPLATES) {
      const refs = [template.sideA, template.sideB]
        .filter((slot): slot is Extract<SlotRef, { type: "winnerOf" | "loserOf" }> => slot.type === "winnerOf" || slot.type === "loserOf")
        .map((slot) => slot.matchNo);
      if (refs.some((ref) => ref === matchNo || dependents.has(ref)) && !dependents.has(template.matchNo)) {
        dependents.add(template.matchNo);
        changed = true;
      }
    }
  }

  return [...dependents].sort((a, b) => a - b);
}

export function clearDownstreamWinners(winnersByMatchNo: Record<number, string>, matchNo: number): Record<number, string> {
  const next = { ...winnersByMatchNo };
  for (const downstream of getDownstreamMatchNos(matchNo)) delete next[downstream];
  return next;
}

export function validateWinnerForMatch(match: ResolvedMatch, winner?: string): string | undefined {
  if (!winner) return undefined;
  if (winner !== match.sideA && winner !== match.sideB) {
    return `M${match.matchNo}: ${winner} 不在 ${match.sideA ?? "TBD"} / ${match.sideB ?? "TBD"} 中。`;
  }
  return undefined;
}

function range(start: number, end: number): MatchNo[] {
  const values: MatchNo[] = [];
  for (let current = start; current <= end; current += 1) values.push(current as MatchNo);
  return values;
}
