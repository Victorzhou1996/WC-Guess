"use client";

import { useMemo, useState } from "react";
import { Lock, Save } from "lucide-react";
import { BracketPicker } from "@/components/BracketPicker";
import { ImportExport } from "@/components/ImportExport";
import { MoveControls } from "@/components/MoveControls";
import { TeamPill } from "@/components/TeamPill";
import { useAppState } from "@/components/useAppState";
import { GROUP_LETTERS } from "@/data/teams";
import { buildFullBracketFromWinners } from "@/lib/bracket";
import { lockPrediction, refreshDraftThirdPlaces } from "@/lib/predictions";
import { validateDraftForLock } from "@/lib/validation";
import type { GroupLetter, PredictionDraft, ThirdPlaceEntry } from "@/types/tournament";

export default function PredictionPage() {
  const { state, setState, ready } = useAppState();
  const [activeUserId, setActiveUserId] = useState("u1");
  const [errors, setErrors] = useState<string[]>([]);
  const draft = state.drafts[activeUserId];
  const locked = state.lockedPredictions[activeUserId];

  const snapshot = useMemo(
    () => (draft ? buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, draft.winnersByMatchNo) : undefined),
    [draft],
  );

  if (!ready || !draft || !snapshot) return <div className="page-shell">加载中...</div>;

  function updateDraft(nextDraft: PredictionDraft) {
    setErrors([]);
    setState({
      ...state,
      drafts: {
        ...state.drafts,
        [activeUserId]: nextDraft,
      },
    });
  }

  function moveGroupTeam(group: GroupLetter, index: number, direction: -1 | 1) {
    const ranking = [...draft.groupRankings[group]];
    const target = index + direction;
    if (target < 0 || target >= ranking.length) return;
    [ranking[index], ranking[target]] = [ranking[target], ranking[index]];
    updateDraft(
      refreshDraftThirdPlaces({
        ...draft,
        groupRankings: {
          ...draft.groupRankings,
          [group]: ranking,
        },
        winnersByMatchNo: {},
      }),
    );
  }

  function moveThird(index: number, direction: -1 | 1) {
    const next = [...draft.thirdPlaceOrder];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    updateDraft({ ...draft, thirdPlaceOrder: next, winnersByMatchNo: {} });
  }

  function submitLock() {
    const validationErrors = validateDraftForLock(draft);
    if (validationErrors.length) {
      setErrors(validationErrors);
      return;
    }
    const { prediction, version } = lockPrediction(draft, locked?.version ?? 0);
    setState({
      ...state,
      lockedPredictions: {
        ...state.lockedPredictions,
        [activeUserId]: prediction,
      },
      predictionVersions: [...state.predictionVersions, version],
    });
    setErrors([]);
  }

  return (
    <div className="page-shell">
      <div className="page-title">
        <div>
          <p className="eyebrow">预测提交</p>
          <h1>提交并锁定预测</h1>
          <p>每名玩家使用一个标签页。调整小组排名或小组第三顺序后，后续淘汰赛选择会自动清空，保证路径合法。</p>
        </div>
        <ImportExport state={state} setState={setState} />
      </div>

      <div className="user-tabs" role="tablist" aria-label="玩家">
        {state.users.map((user) => (
          <button key={user.id} type="button" className={user.id === activeUserId ? "active" : ""} onClick={() => setActiveUserId(user.id)}>
            {user.displayName}
            {state.lockedPredictions[user.id] ? " · 已锁定" : ""}
          </button>
        ))}
      </div>

      {locked && (
        <div className="notice">
          已锁定第 {locked.version} 版，哈希 {locked.predictionHash}。截止前再次锁定会生成新的不可变版本。
        </div>
      )}

      {errors.length > 0 && (
        <div className="error-list">
          <strong>请先修复这些项目：</strong>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="panel">
        <h2>1. 小组排名</h2>
        <div className="group-grid">
          {GROUP_LETTERS.map((group) => (
            <article className="group-card" key={group}>
              <h3>小组 {group}</h3>
              {draft.groupRankings[group].map((teamId, index) => (
                <div className="rank-row" key={teamId}>
                  <span className="rank-number">{index + 1}</span>
                  <TeamPill teamId={teamId} />
                  <MoveControls
                    onUp={() => moveGroupTeam(group, index, -1)}
                    onDown={() => moveGroupTeam(group, index, 1)}
                    disabledUp={index === 0}
                    disabledDown={index === draft.groupRankings[group].length - 1}
                  />
                </div>
              ))}
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>2. 最佳小组第三顺序</h2>
        <ThirdPlaceEditor entries={draft.thirdPlaceOrder} onMove={moveThird} />
      </section>

      <section className="panel">
        <h2>3. 淘汰赛和三四名决赛</h2>
        <BracketPicker snapshot={snapshot} winnersByMatchNo={draft.winnersByMatchNo} onChange={(winnersByMatchNo) => updateDraft({ ...draft, winnersByMatchNo })} />
      </section>

      <div className="actions">
        <button type="button" className="secondary-button" onClick={() => updateDraft({ ...draft })}>
          <Save size={16} />
          保存草稿
        </button>
        <button type="button" className="primary-button" onClick={submitLock}>
          <Lock size={16} />
          提交并锁定预测
        </button>
      </div>
    </div>
  );
}

function ThirdPlaceEditor({ entries, onMove }: { entries: ThirdPlaceEntry[]; onMove: (index: number, direction: -1 | 1) => void }) {
  return (
    <div className="third-list">
      {entries.map((entry, index) => (
        <div className={index < 8 ? "third-row qualifies" : "third-row"} key={entry.group}>
          <span className="rank-number">{index + 1}</span>
          <span>
            <TeamPill teamId={entry.teamId} /> <span className="badge">3{entry.group}</span> {index < 8 ? <span className="badge good">晋级</span> : <span className="badge">淘汰</span>}
          </span>
          <MoveControls onUp={() => onMove(index, -1)} onDown={() => onMove(index, 1)} disabledUp={index === 0} disabledDown={index === entries.length - 1} />
        </div>
      ))}
    </div>
  );
}
