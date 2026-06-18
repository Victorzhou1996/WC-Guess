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

  if (!ready) return <div className="page-shell">加载中...</div>;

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
          <p className="eyebrow">赛果录入</p>
          <h1>录入真实赛果</h1>
          <p>录入官方小组排名、严格的小组第三顺序，以及淘汰赛和三四名决赛胜者。每次保存都会生成一个赛果版本。</p>
        </div>
        <ImportExport state={state} setState={setState} />
      </div>

      {state.actualResult && (
        <div className="notice">
          当前真实赛果第 {state.actualResult.version} 版，哈希 {state.actualResult.resultHash}。
        </div>
      )}

      {errors.length > 0 && (
        <div className="error-list">
          <strong>无法保存赛果：</strong>
          <ul>
            {errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        </div>
      )}

      <section className="panel">
        <h2>官方小组排名</h2>
        <div className="group-grid">
          {GROUP_LETTERS.map((group) => (
            <article className="group-card" key={group}>
              <h3>小组 {group}</h3>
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
        <h2>官方小组第三顺序</h2>
        <div className="third-list">
          {thirdPlaceOrder.map((entry, index) => (
            <div className={index < 8 ? "third-row qualifies" : "third-row"} key={entry.group}>
              <span className="rank-number">{index + 1}</span>
              <span>
                <TeamPill teamId={entry.teamId} /> <span className="badge">3{entry.group}</span> {index < 8 ? <span className="badge good">晋级</span> : <span className="badge">淘汰</span>}
              </span>
              <MoveControls onUp={() => moveThird(index, -1)} onDown={() => moveThird(index, 1)} disabledUp={index === 0} disabledDown={index === thirdPlaceOrder.length - 1} />
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>真实淘汰赛胜者</h2>
        <BracketPicker snapshot={snapshot} winnersByMatchNo={winnersByMatchNo} onChange={setWinnersByMatchNo} label="设置真实胜者" />
      </section>

      <section className="panel">
        <h2>更正备注</h2>
        <textarea value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} placeholder="可选：记录本次录入或更正原因" />
        <div className="actions">
          <button type="button" className="secondary-button" onClick={() => setWinnersByMatchNo({})}>
            <RotateCcw size={16} />
            清空胜者
          </button>
          <button type="button" className="primary-button" onClick={persistActual}>
            <Save size={16} />
            保存真实赛果版本
          </button>
        </div>
      </section>
    </div>
  );
}
