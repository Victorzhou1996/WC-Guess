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

  if (!ready || !draft || !snapshot) return <div className="page-shell">Loading...</div>;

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
          <p className="eyebrow">Prediction entry</p>
          <h1>Submit and lock predictions</h1>
          <p>Use one tab per player. Changing group or third-place order clears downstream knockout picks so the bracket stays legal.</p>
        </div>
        <ImportExport state={state} setState={setState} />
      </div>

      <div className="user-tabs" role="tablist" aria-label="Players">
        {state.users.map((user) => (
          <button key={user.id} type="button" className={user.id === activeUserId ? "active" : ""} onClick={() => setActiveUserId(user.id)}>
            {user.displayName}
            {state.lockedPredictions[user.id] ? " · locked" : ""}
          </button>
        ))}
      </div>

      {locked && (
        <div className="notice">
          Locked snapshot: version {locked.version}, hash {locked.predictionHash}. Locking again before the real deadline creates a new immutable version.
        </div>
      )}

      {errors.length > 0 && (
        <div className="error-list">
          <strong>Fix before locking:</strong>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="panel">
        <h2>1. Group rankings</h2>
        <div className="group-grid">
          {GROUP_LETTERS.map((group) => (
            <article className="group-card" key={group}>
              <h3>Group {group}</h3>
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
        <h2>2. Best third-place order</h2>
        <ThirdPlaceEditor entries={draft.thirdPlaceOrder} onMove={moveThird} />
      </section>

      <section className="panel">
        <h2>3. Knockout bracket</h2>
        <BracketPicker snapshot={snapshot} winnersByMatchNo={draft.winnersByMatchNo} onChange={(winnersByMatchNo) => updateDraft({ ...draft, winnersByMatchNo })} />
      </section>

      <div className="actions">
        <button type="button" className="secondary-button" onClick={() => updateDraft({ ...draft })}>
          <Save size={16} />
          Save draft
        </button>
        <button type="button" className="primary-button" onClick={submitLock}>
          <Lock size={16} />
          Lock prediction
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
            <TeamPill teamId={entry.teamId} /> <span className="badge">3{entry.group}</span> {index < 8 ? <span className="badge good">advances</span> : <span className="badge">out</span>}
          </span>
          <MoveControls onUp={() => onMove(index, -1)} onDown={() => onMove(index, 1)} disabledUp={index === 0} disabledDown={index === entries.length - 1} />
        </div>
      ))}
    </div>
  );
}
