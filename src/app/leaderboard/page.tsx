"use client";

import { ImportExport } from "@/components/ImportExport";
import { useAppState } from "@/components/useAppState";
import { buildLeaderboard } from "@/lib/leaderboard";

export default function LeaderboardPage() {
  const { state, setState, ready } = useAppState();
  if (!ready) return <div className="page-shell">Loading...</div>;

  const predictions = Object.values(state.lockedPredictions);
  const leaderboard = buildLeaderboard(predictions, state.actualResult);

  return (
    <div className="page-shell">
      <div className="page-title">
        <div>
          <p className="eyebrow">Leaderboard</p>
          <h1>Scores and breakdown</h1>
          <p>Final MVP score is group stage plus original knockout score. Bonus, betting, buy-in, and route adoption are held at zero for this version.</p>
        </div>
        <ImportExport state={state} setState={setState} />
      </div>

      {!state.actualResult && <div className="notice">No actual result has been saved yet. Use Admin to enter results before scoring.</div>}
      {predictions.length === 0 && <div className="notice">No locked predictions yet. Use Prediction to lock at least one player snapshot.</div>}

      <section className="score-grid">
        <article className="score-card">
          <span className="badge">locked predictions</span>
          <div className="score-number">{predictions.length}/4</div>
        </article>
        <article className="score-card">
          <span className="badge">actual versions</span>
          <div className="score-number">{state.actualResultVersions.length}</div>
        </article>
        <article className="score-card">
          <span className="badge">MVP max</span>
          <div className="score-number">900</div>
        </article>
      </section>

      <section>
        {leaderboard.map((score, index) => (
          <article className="leaderboard-row" key={score.userId}>
            <div className="leaderboard-main">
              <strong>#{index + 1}</strong>
              <div>
                <strong>{score.displayName}</strong>
                {score.invariants.length > 0 && <span className="badge warn">check invariants</span>}
              </div>
              <div>
                <div className="score-number">{score.finalScore}</div>
                <div className="score-small">total</div>
              </div>
              <div>
                <div className="score-small">{score.groupStageScore.total}</div>
                <div className="score-small">group</div>
              </div>
              <div>
                <div className="score-small">{score.knockoutOriginalScore.total}</div>
                <div className="score-small">knockout</div>
              </div>
              <div>
                <div className="score-small">0</div>
                <div className="score-small">bonus</div>
              </div>
            </div>
            <details>
              <summary>Score breakdown</summary>
              <div className="score-grid">
                <div className="score-card">
                  <h3>Group stage</h3>
                  <p>Rank {score.groupStageScore.teamRankScore} · top two {score.groupStageScore.topTwoIdentityScore} · winners {score.groupStageScore.groupWinnerBonusScore} · third {score.groupStageScore.bestThirdScore}</p>
                </div>
                <div className="score-card">
                  <h3>Knockout</h3>
                  <p>Progress {score.knockoutOriginalScore.progressScore} · path {score.knockoutOriginalScore.pathPositionScore}</p>
                </div>
              </div>
              <table className="event-table">
                <thead>
                  <tr>
                    <th>Rule</th>
                    <th>Subject</th>
                    <th>Points</th>
                    <th>Explanation</th>
                  </tr>
                </thead>
                <tbody>
                  {score.events.map((event) => (
                    <tr key={event.id}>
                      <td>{event.ruleId}</td>
                      <td>{event.subject}</td>
                      <td>
                        {event.points}/{event.maxPoints}
                      </td>
                      <td>{event.explanation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </article>
        ))}
      </section>
    </div>
  );
}
