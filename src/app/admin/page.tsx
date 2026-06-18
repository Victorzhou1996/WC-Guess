"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { BracketPicker } from "@/components/BracketPicker";
import { ImportExport } from "@/components/ImportExport";
import { MoveControls } from "@/components/MoveControls";
import { TeamPill } from "@/components/TeamPill";
import { useAppState } from "@/components/useAppState";
import { GROUP_LETTERS, GROUPS } from "@/data/teams";
import { buildFullBracketFromWinners, buildThirdPlaceOrder } from "@/lib/bracket";
import { saveActualResult } from "@/lib/predictions";
import { validateActualResult, validateGroupRankings, validateThirdPlaceOrder } from "@/lib/validation";
import type { GroupLetter, GroupRankings, ThirdPlaceEntry } from "@/types/tournament";

export default function AdminPage() {
  const { state, setState, ready } = useAppState();
  const [groupRankings, setGroupRankings] = useState<GroupRankings>(state.actualResult?.groupRankings ?? GROUPS);
  const [thirdPlaceOrder, setThirdPlaceOrder] = useState<ThirdPlaceEntry[]>(state.actualResult?.thirdPlaceOrder ?? buildThirdPlaceOrder(GROUPS));
  const [winnersByMatchNo, setWinnersByMatchNo] = useState<Record<number, string>>(state.actualResult?.winnersByMatchNo ?? {});
  const [correctionReason, setCorrectionReason] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  const snapshot = useMemo(() => buildFullBracketFromWinners(groupRankings, thirdPlaceOrder, winnersByMatchNo), [groupRankings, thirdPlaceOrder, winnersByMatchNo]);

  if (!ready) return <div className="page-shell">Loading...</div>;

  function moveGroupTeam(group: GroupLetter, index: number, direction: -1 | 1) {
    const ranking = [...groupRankings[group]];
    const target = index + direction;
    if (target < 0 || target >= ranking.length) return;
    [ranking[index], ranking[target]] = [ranking[target], ranking[index]];
    const nextRankings = { ...groupRankings, [group]: ranking };
    setGroupRankings(nextRankings);
    setThirdPlaceOrder(buildThirdPlaceOrder(nextRankings));
    setWinnersByMatchNo({});
    setErrors([]);
  }

  function moveThird(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= thirdPlaceOrder.length) return;
    const next = [...thirdPlaceOrder];
    [next[index], next[target]] = [next[target], next[index]];
    setThirdPlaceOrder(next);
    setWinnersByMatchNo({});
    setErrors([]);
  }

  function persistActual() {
    const preliminary = [...validateGroupRankings(groupRankings), ...validateThirdPlaceOrder(groupRankings, thirdPlaceOrder)];
    if (preliminary.length) {
      setErrors(preliminary);
      return;
    }

    const { actual, version } = saveActualResult({
      groupRankings,
      thirdPlaceOrder,
      winnersByMatchNo,
      previousVersion: state.actualResult?.version,
      correctionReason: correctionReason || undefined,
    });
    const actualErrors = validateActualResult(actual);
    if (actualErrors.length) {
      setErrors(actualErrors);
      return;
    }
    setState({
      ...state,
      actualResult: actual,
      actualResultVersions: [...state.actualResultVersions, version],
    });
    setErrors([]);
    setCorrectionReason("");
  }

  return (
    <div className="page-shell">
      <div className="page-title">
        <div>
          <p className="eyebrow">Admin results</p>
          <h1>Enter actual results</h1>
          <p>Enter official ranked group tables, strict third-place order, then match winners. Corrections create a new actual result version.</p>
        </div>
        <ImportExport state={state} setState={setState} />
      </div>

      {state.actualResult && (
        <div className="notice">
          Current actual result version {state.actualResult.version}, hash {state.actualResult.resultHash}.
        </div>
      )}

      {errors.length > 0 && (
        <div className="error-list">
          <strong>Cannot save result:</strong>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="panel">
        <h2>Official group rankings</h2>
        <div className="group-grid">
          {GROUP_LETTERS.map((group) => (
            <article className="group-card" key={group}>
              <h3>Group {group}</h3>
              {groupRankings[group].map((teamId, index) => (
                <div className="rank-row" key={teamId}>
                  <span className="rank-number">{index + 1}</span>
                  <TeamPill teamId={teamId} />
                  <MoveControls
                    onUp={() => moveGroupTeam(group, index, -1)}
                    onDown={() => moveGroupTeam(group, index, 1)}
                    disabledUp={index === 0}
                    disabledDown={index === groupRankings[group].length - 1}
                  />
                </div>
              ))}
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Official third-place order</h2>
        <div className="third-list">
          {thirdPlaceOrder.map((entry, index) => (
            <div className={index < 8 ? "third-row qualifies" : "third-row"} key={entry.group}>
              <span className="rank-number">{index + 1}</span>
              <span>
                <TeamPill teamId={entry.teamId} /> <span className="badge">3{entry.group}</span> {index < 8 ? <span className="badge good">advances</span> : <span className="badge">out</span>}
              </span>
              <MoveControls onUp={() => moveThird(index, -1)} onDown={() => moveThird(index, 1)} disabledUp={index === 0} disabledDown={index === thirdPlaceOrder.length - 1} />
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Actual knockout winners</h2>
        <BracketPicker snapshot={snapshot} winnersByMatchNo={winnersByMatchNo} onChange={setWinnersByMatchNo} label="Set actual winner" />
      </section>

      <section className="panel">
        <h2>Correction note</h2>
        <textarea value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} placeholder="Optional reason for result entry or correction" />
        <div className="actions">
          <button type="button" className="secondary-button" onClick={() => setWinnersByMatchNo({})}>
            <RotateCcw size={16} />
            Clear winners
          </button>
          <button type="button" className="primary-button" onClick={persistActual}>
            <Save size={16} />
            Save actual version
          </button>
        </div>
      </section>
    </div>
  );
}
