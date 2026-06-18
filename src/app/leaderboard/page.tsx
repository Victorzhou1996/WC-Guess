"use client";

import { ImportExport } from "@/components/ImportExport";
import { useAppState } from "@/components/useAppState";
import { buildLeaderboard } from "@/lib/leaderboard";

export default function LeaderboardPage() {
  const { state, setState, ready } = useAppState();
  if (!ready) return <div className="page-shell">加载中...</div>;

  const predictions = Object.values(state.lockedPredictions);
  const leaderboard = buildLeaderboard(predictions, state.actualResult);

  return (
    <div className="page-shell">
      <div className="page-title">
        <div>
          <p className="eyebrow">排行榜</p>
          <h1>分数和明细</h1>
          <p>最终得分由小组赛和淘汰赛组成。本版本不计算额外奖金、下注或买入。</p>
        </div>
        <ImportExport state={state} setState={setState} />
      </div>

      {!state.actualResult && <div className="notice">还没有保存真实赛果。请先到“录入赛果”页面保存赛果后再计分。</div>}
      {predictions.length === 0 && <div className="notice">还没有锁定预测。请先到“提交预测”页面锁定至少一名玩家的预测。</div>}

      <section className="score-grid">
        <article className="score-card">
          <span className="badge">已锁定预测</span>
          <div className="score-number">{predictions.length}/4</div>
        </article>
        <article className="score-card">
          <span className="badge">赛果版本</span>
          <div className="score-number">{state.actualResultVersions.length}</div>
        </article>
        <article className="score-card">
          <span className="badge">满分</span>
          <div className="score-number">1000</div>
        </article>
      </section>

      <section>
        {leaderboard.map((score, index) => (
          <article className="leaderboard-row" key={score.userId}>
            <div className="leaderboard-main">
              <strong>#{index + 1}</strong>
              <div>
                <strong>{score.displayName}</strong>
                {score.invariants.length > 0 && <span className="badge warn">需要检查</span>}
              </div>
              <div>
                <div className="score-number">{score.finalScore}</div>
                <div className="score-small">总分</div>
              </div>
              <div>
                <div className="score-small">{score.groupStageScore.total}</div>
                <div className="score-small">小组赛</div>
              </div>
              <div>
                <div className="score-small">{score.knockoutOriginalScore.total}</div>
                <div className="score-small">淘汰赛</div>
              </div>
              <div>
                <div className="score-small">0</div>
                <div className="score-small">额外</div>
              </div>
            </div>
            <details>
              <summary>计分明细</summary>
              <div className="score-grid">
                <div className="score-card">
                  <h3>小组赛</h3>
                  <p>排名 {score.groupStageScore.teamRankScore} · 前二 {score.groupStageScore.topTwoIdentityScore} · 小组第一 {score.groupStageScore.groupWinnerBonusScore} · 小组第三 {score.groupStageScore.bestThirdScore}</p>
                </div>
                <div className="score-card">
                  <h3>淘汰赛</h3>
                  <p>晋级 {score.knockoutOriginalScore.progressScore} · 路径 {score.knockoutOriginalScore.pathPositionScore}</p>
                </div>
              </div>
              <table className="event-table">
                <thead>
                  <tr>
                    <th>规则</th>
                    <th>对象</th>
                    <th>分数</th>
                    <th>说明</th>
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
