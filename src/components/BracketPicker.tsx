"use client";

import { Trophy } from "lucide-react";
import { matchesByRound, clearDownstreamWinners } from "@/lib/bracket";
import { TeamPill } from "@/components/TeamPill";
import type { BracketSnapshot, Round } from "@/types/tournament";

const ROUNDS: Round[] = ["R32", "R16", "QF", "SF", "THIRD_PLACE", "FINAL"];
const ROUND_LABELS: Record<Round, string> = {
  R32: "32 强",
  R16: "16 强",
  QF: "8 强",
  SF: "半决赛",
  THIRD_PLACE: "三四名决赛",
  FINAL: "决赛",
};

export function BracketPicker({
  snapshot,
  winnersByMatchNo,
  onChange,
  label = "选择胜者",
}: {
  snapshot: BracketSnapshot;
  winnersByMatchNo: Record<number, string>;
  onChange: (next: Record<number, string>) => void;
  label?: string;
}) {
  return (
    <div className="bracket-grid">
      {ROUNDS.map((round) => (
        <section className="round-column" key={round}>
          <h3>{ROUND_LABELS[round]}</h3>
          {matchesByRound(snapshot, round).map((match) => {
            const winner = winnersByMatchNo[match.matchNo];
            return (
              <article className="match-card" key={match.matchNo}>
                <div className="match-topline">
                  <span>M{match.matchNo}</span>
                  {match.matchNo === 104 && <Trophy size={16} aria-hidden="true" />}
                </div>
                <button
                  type="button"
                  disabled={!match.sideA}
                  className={winner === match.sideA ? "team-choice selected" : "team-choice"}
                  onClick={() => onChange({ ...clearDownstreamWinners(winnersByMatchNo, match.matchNo), [match.matchNo]: match.sideA! })}
                  aria-label={`${label} ${match.sideA ?? "TBD"}，第 ${match.matchNo} 场`}
                >
                  <TeamPill teamId={match.sideA} muted={!match.sideA} />
                </button>
                <button
                  type="button"
                  disabled={!match.sideB}
                  className={winner === match.sideB ? "team-choice selected" : "team-choice"}
                  onClick={() => onChange({ ...clearDownstreamWinners(winnersByMatchNo, match.matchNo), [match.matchNo]: match.sideB! })}
                  aria-label={`${label} ${match.sideB ?? "TBD"}，第 ${match.matchNo} 场`}
                >
                  <TeamPill teamId={match.sideB} muted={!match.sideB} />
                </button>
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}
