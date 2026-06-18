import { describe, expect, it } from "vitest";
import { GROUPS } from "@/data/teams";
import { BEST_THIRD_MATRIX } from "@/data/thirdPlaceMatrix";
import { buildFullBracketFromWinners, buildThirdPlaceOrder } from "@/lib/bracket";
import { lockPrediction, makeDraft, saveActualResult } from "@/lib/predictions";
import { calculateFinalScore, scoreTeamRank } from "@/lib/scoring";
import { validateDraftForLock, validateMatrixCompleteness } from "@/lib/validation";

describe("third-place matrix", () => {
  it("contains all 495 combinations and required sample rows", () => {
    expect(validateMatrixCompleteness()).toEqual([]);
    expect(Object.keys(BEST_THIRD_MATRIX)).toHaveLength(495);
    expect(BEST_THIRD_MATRIX.EFGHIJKL).toEqual({ 79: "E", 85: "J", 81: "I", 74: "F", 82: "H", 77: "G", 87: "L", 80: "K" });
    expect(BEST_THIRD_MATRIX.ABCDEFGH).toEqual({ 79: "H", 85: "G", 81: "B", 74: "C", 82: "A", 77: "F", 87: "D", 80: "E" });
  });
});

describe("group scoring", () => {
  it("scores rank differences", () => {
    expect(scoreTeamRank(1, 1)).toBe(4);
    expect(scoreTeamRank(2, 3)).toBe(1);
    expect(scoreTeamRank(1, 3)).toBe(0);
  });
});

describe("bracket paths", () => {
  it("resolves fixed R16 path from R32 winners", () => {
    const thirdPlaceOrder = buildThirdPlaceOrder(GROUPS);
    const winners = {
      74: "GER",
      77: "FRA",
      73: "RSA",
      75: "NED",
    };
    const bracket = buildFullBracketFromWinners(GROUPS, thirdPlaceOrder, winners);
    expect(bracket.matches[89].sideA).toBe("GER");
    expect(bracket.matches[89].sideB).toBe("FRA");
    expect(bracket.matches[90].sideA).toBe("RSA");
    expect(bracket.matches[90].sideB).toBe("NED");
  });
});

describe("prediction snapshots and scoring", () => {
  it("scores a perfect base prediction as 900", () => {
    const draft = makeDraft("u1", "Player 1", GROUPS);
    draft.winnersByMatchNo = fillBracketByAlwaysPickingSideA(draft);
    expect(validateDraftForLock(draft)).toEqual([]);

    const { prediction } = lockPrediction(draft);
    const { actual } = saveActualResult({
      groupRankings: GROUPS,
      thirdPlaceOrder: draft.thirdPlaceOrder,
      winnersByMatchNo: draft.winnersByMatchNo,
    });

    const score = calculateFinalScore(prediction, actual);
    expect(score.groupStageScore.total).toBe(400);
    expect(score.knockoutOriginalScore.total).toBe(500);
    expect(score.finalScore).toBe(900);
    expect(score.invariants).toEqual([]);
    expect(score.events.some((event) => event.points === 0)).toBe(true);
  });

  it("creates immutable-looking versioned snapshots and result corrections", () => {
    const draft = makeDraft("u1", "Player 1", GROUPS);
    draft.winnersByMatchNo = fillBracketByAlwaysPickingSideA(draft);
    const locked1 = lockPrediction(draft);
    const locked2 = lockPrediction(draft, locked1.prediction.version);

    expect(locked1.prediction.version).toBe(1);
    expect(locked2.prediction.version).toBe(2);
    expect(locked1.prediction.predictionHash).toBe(locked2.prediction.predictionHash);

    const result1 = saveActualResult({
      groupRankings: GROUPS,
      thirdPlaceOrder: draft.thirdPlaceOrder,
      winnersByMatchNo: draft.winnersByMatchNo,
    });
    const result2 = saveActualResult({
      groupRankings: GROUPS,
      thirdPlaceOrder: draft.thirdPlaceOrder,
      winnersByMatchNo: draft.winnersByMatchNo,
      previousVersion: result1.actual.version,
      correctionReason: "manual correction test",
    });

    expect(result1.actual.version).toBe(1);
    expect(result2.actual.version).toBe(2);
    expect(result2.version.correctionReason).toBe("manual correction test");
  });
});

function fillBracketByAlwaysPickingSideA(draft: ReturnType<typeof makeDraft>): Record<number, string> {
  const winners: Record<number, string> = {};
  for (const matchNo of [73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 104]) {
    const bracket = buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, winners);
    const sideA = bracket.matches[matchNo].sideA;
    if (!sideA) throw new Error(`M${matchNo} sideA is unresolved`);
    winners[matchNo] = sideA;
  }
  return winners;
}
