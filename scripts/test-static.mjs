import assert from "node:assert/strict";
import { GROUPS } from "../src/static/data.js";
import { BEST_THIRD_MATRIX } from "../src/static/thirdPlaceMatrix.js";
import {
  buildFullBracketFromWinners,
  buildThirdPlaceOrder,
  calculateFinalScore,
  fillBracketByAlwaysPickingSideA,
  lockPrediction,
  makeDraft,
  saveActualResult,
  validateDraftForLock,
  validateMatrixCompleteness,
} from "../src/static/core.js";

assert.equal(Object.keys(BEST_THIRD_MATRIX).length, 495);
assert.deepEqual(validateMatrixCompleteness(), []);
assert.deepEqual(BEST_THIRD_MATRIX.EFGHIJKL, { 79: "E", 85: "J", 81: "I", 74: "F", 82: "H", 77: "G", 87: "L", 80: "K" });
assert.deepEqual(BEST_THIRD_MATRIX.ABCDEFGH, { 79: "H", 85: "G", 81: "B", 74: "C", 82: "A", 77: "F", 87: "D", 80: "E" });

const draft = makeDraft("u1", "Player 1");
draft.winnersByMatchNo = fillBracketByAlwaysPickingSideA(draft);
assert.deepEqual(validateDraftForLock(draft), []);

const { prediction } = lockPrediction(draft);
const { actual } = saveActualResult({
  groupRankings: GROUPS,
  thirdPlaceOrder: draft.thirdPlaceOrder,
  winnersByMatchNo: draft.winnersByMatchNo,
});
const score = calculateFinalScore(prediction, actual);
assert.equal(score.groupStageScore.total, 400);
assert.equal(score.knockoutOriginalScore.total, 500);
assert.equal(score.finalScore, 900);
assert.deepEqual(score.invariants, []);

const bracket = buildFullBracketFromWinners(GROUPS, buildThirdPlaceOrder(GROUPS), {
  74: "GER",
  77: "FRA",
  73: "RSA",
  75: "NED",
});
assert.equal(bracket.matches[89].sideA, "GER");
assert.equal(bracket.matches[89].sideB, "FRA");
assert.equal(bracket.matches[90].sideA, "RSA");
assert.equal(bracket.matches[90].sideB, "NED");

console.log("static MVP tests passed");
