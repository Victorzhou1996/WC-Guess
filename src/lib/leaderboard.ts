import { calculateFinalScore } from "@/lib/scoring";
import type { ActualResult, Prediction, ScoreBreakdown } from "@/types/tournament";

export function buildLeaderboard(predictions: Prediction[], actual?: ActualResult): ScoreBreakdown[] {
  if (!actual) return [];

  return predictions
    .map((prediction) => calculateFinalScore(prediction, actual))
    .sort((a, b) => b.finalScore - a.finalScore || b.knockoutOriginalScore.total - a.knockoutOriginalScore.total || a.displayName.localeCompare(b.displayName));
}
