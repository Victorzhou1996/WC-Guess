import { GROUP_LETTERS, GROUPS, KNOCKOUT_TEMPLATES, TEAM_FLAG_CODES, TEAM_NAMES } from "./data.js";
import {
  buildFullBracketFromWinners,
  buildLeaderboard,
  clearDownstreamWinners,
  createInitialState,
  DEFAULT_USERS,
  lockPrediction,
  refreshDraftThirdPlaces,
  saveActualResult,
  validateActualResult,
  validateDraftForLock,
} from "./core.js";

const STORAGE_KEY = "world-cup-2026-predictor-state-v1";
const LEGACY_DEFAULT_DISPLAY_NAMES = {
  u1: "Player 1",
  u2: "Player 2",
  u3: "Player 3",
  u4: "Player 4",
};
let state = loadState();
let route = "prediction";
let activeUserId = state.users[0]?.id ?? "u1";
let bracketLineFrame = 0;
let adminDraft = state.actualResult
  ? structuredClone(state.actualResult)
  : {
      groupRankings: structuredClone(GROUPS),
      thirdPlaceOrder: GROUP_LETTERS.map((group) => ({ group, teamId: GROUPS[group][2] })),
      winnersByMatchNo: {},
      correctionReason: "",
    };

document.querySelectorAll("[data-route]").forEach((button) => {
  button.addEventListener("click", () => {
    route = button.dataset.route;
    render();
  });
});

render();

function render() {
  saveState();
  document.querySelectorAll("[data-route]").forEach((button) => button.classList.toggle("active", button.dataset.route === route));
  const app = document.querySelector("#app");
  if (route === "prediction") app.innerHTML = renderPrediction();
  else if (route === "admin") app.innerHTML = renderAdmin();
  else if (route === "leaderboard") app.innerHTML = renderLeaderboard();
  else if (route === "rules") app.innerHTML = renderRules();
  else app.innerHTML = renderHome();
  bindCommon();
  if (route === "prediction") bindPrediction();
  if (route === "admin") bindAdmin();
  scheduleBracketLinePositioning();
}

window.addEventListener("resize", scheduleBracketLinePositioning);

function renderHome() {
  return `
    <div class="page-shell">
      <section class="hero-panel">
        <div class="hero-kicker"><span class="live-dot"></span> 本地 MVP · 4 名玩家 · 满分 1000</div>
        <h1>2026 世界杯预测控制台</h1>
        <p class="hero-copy">提交四名玩家的锁定预测，录入真实赛果，并在排行榜里查看每一分的来源。</p>
        <div class="hero-actions">
          <button class="primary-button" data-route-jump="prediction" type="button">开始预测</button>
          <button class="secondary-button" data-route-jump="leaderboard" type="button">查看排行榜</button>
        </div>
      </section>
      <section class="feature-grid">
        <article><h2>锁定快照</h2><p>每次锁定都会保存原始输入、生成后的淘汰赛路径、版本信息和稳定哈希。</p></article>
        <article><h2>本地保存</h2><p>数据保存在当前浏览器里，可以用 JSON 导出和导入做备份。</p></article>
        <article><h2>可追溯计分</h2><p>小组赛 500 分和淘汰赛 500 分都会拆成可查看的计分事件。</p></article>
      </section>
    </div>
  `;
}

function renderPrediction() {
  const draft = state.drafts[activeUserId];
  const locked = state.lockedPredictions[activeUserId];
  const bracket = buildFullBracketFromWinners(draft.groupRankings, draft.thirdPlaceOrder, draft.winnersByMatchNo);
  return `
    <div class="page-shell">
      ${renderPageTitle("预测提交", "提交并锁定预测", "每名玩家使用一个标签页。调整小组排名或小组第三顺序后，后续淘汰赛选择会自动清空，保证路径合法。")}
      ${renderUserTabs()}
      <section class="panel compact-panel">
        <h2>玩家名字</h2>
        <div class="name-grid">
          ${state.users
            .map(
              (user) => `
              <label>
                <span>${escapeHtml(user.id.toUpperCase())}</span>
                <input class="player-name-input" data-player-name="${user.id}" value="${escapeHtml(user.displayName)}" />
              </label>`,
            )
            .join("")}
        </div>
      </section>
      ${locked ? `<div class="notice">已锁定第 ${locked.version} 版，哈希 ${locked.predictionHash}。截止前再次锁定会生成新的不可变版本。</div>` : ""}
      <div id="errors"></div>
      <section class="panel">
        <h2>1. 小组排名和最佳小组第三顺序</h2>
        <div class="group-stage-board">
          <div class="group-grid">${GROUP_LETTERS.map((group) => renderGroupCard(draft.groupRankings, group, "pred-group")).join("")}</div>
          <section class="third-place-board">
            <h3>最佳小组第三顺序</h3>
            ${renderThirdList(draft.thirdPlaceOrder, "pred-third")}
          </section>
        </div>
      </section>
      <section class="panel">
        <h2>2. 淘汰赛和三四名决赛</h2>
        ${renderBracket(bracket, draft.winnersByMatchNo, "pred-winner")}
      </section>
      <div class="actions">
        <button class="secondary-button" type="button" id="save-draft">保存草稿</button>
        <button class="primary-button" type="button" id="lock-prediction">提交并锁定预测</button>
      </div>
    </div>
  `;
}

function renderAdmin() {
  const bracket = buildFullBracketFromWinners(adminDraft.groupRankings, adminDraft.thirdPlaceOrder, adminDraft.winnersByMatchNo);
  return `
    <div class="page-shell">
      ${renderPageTitle("赛果录入", "录入真实赛果", "录入官方小组排名、严格的小组第三顺序，以及淘汰赛和三四名决赛胜者。每次保存都会生成一个赛果版本。")}
      ${state.actualResult ? `<div class="notice">当前真实赛果第 ${state.actualResult.version} 版，哈希 ${state.actualResult.resultHash}。</div>` : ""}
      <div id="errors"></div>
      <section class="panel">
        <h2>官方小组排名和小组第三顺序</h2>
        <div class="group-stage-board">
          <div class="group-grid">${GROUP_LETTERS.map((group) => renderGroupCard(adminDraft.groupRankings, group, "admin-group")).join("")}</div>
          <section class="third-place-board">
            <h3>最佳小组第三顺序</h3>
            ${renderThirdList(adminDraft.thirdPlaceOrder, "admin-third")}
          </section>
        </div>
      </section>
      <section class="panel">
        <h2>真实淘汰赛胜者</h2>
        ${renderBracket(bracket, adminDraft.winnersByMatchNo, "admin-winner")}
      </section>
      <section class="panel">
        <h2>更正备注</h2>
        <textarea id="correction-reason" placeholder="可选：记录本次录入或更正原因">${escapeHtml(adminDraft.correctionReason ?? "")}</textarea>
        <div class="actions">
          <button class="secondary-button" type="button" id="clear-admin-winners">清空胜者</button>
          <button class="primary-button" type="button" id="save-actual">保存真实赛果版本</button>
        </div>
      </section>
    </div>
  `;
}

function renderLeaderboard() {
  const predictions = Object.values(state.lockedPredictions);
  const leaderboard = buildLeaderboard(predictions, state.actualResult);
  return `
    <div class="page-shell">
      ${renderPageTitle("排行榜", "分数和明细", "最终得分由小组赛和淘汰赛组成。本版本不计算额外奖金、下注或买入。")}
      ${!state.actualResult ? `<div class="notice">还没有保存真实赛果。请先到“录入赛果”页面保存赛果后再计分。</div>` : ""}
      ${predictions.length === 0 ? `<div class="notice">还没有锁定预测。</div>` : ""}
      <section class="score-grid">
        <article class="score-card"><span class="badge">已锁定预测</span><div class="score-number">${predictions.length}/4</div></article>
        <article class="score-card"><span class="badge">赛果版本</span><div class="score-number">${state.actualResultVersions.length}</div></article>
        <article class="score-card"><span class="badge">满分</span><div class="score-number">1000</div></article>
      </section>
      <section>
        ${leaderboard
          .map(
            (score, index) => `
          <article class="leaderboard-row">
            <div class="leaderboard-main">
              <strong>#${index + 1}</strong>
              <div><strong>${escapeHtml(score.displayName)}</strong>${score.invariants.length ? `<span class="badge warn">需要检查</span>` : ""}</div>
              <div><div class="score-number">${score.finalScore}</div><div class="score-small">总分</div></div>
              <div><div class="score-small">${score.groupStageScore.total}</div><div class="score-small">小组赛</div></div>
              <div><div class="score-small">${score.knockoutOriginalScore.total}</div><div class="score-small">淘汰赛</div></div>
              <div><div class="score-small">0</div><div class="score-small">额外</div></div>
            </div>
            <details>
              <summary>计分明细</summary>
              <div class="score-grid">
                <div class="score-card"><h3>小组赛</h3><p>排名 ${score.groupStageScore.teamRankScore} · 前二 ${score.groupStageScore.topTwoIdentityScore} · 小组第一 ${score.groupStageScore.groupWinnerBonusScore} · 小组第三 ${score.groupStageScore.bestThirdScore}</p></div>
                <div class="score-card"><h3>淘汰赛</h3><p>晋级 ${score.knockoutOriginalScore.progressScore} · 路径 ${score.knockoutOriginalScore.pathPositionScore}</p></div>
              </div>
              <table class="event-table">
                <thead><tr><th>规则</th><th>对象</th><th>分数</th><th>说明</th></tr></thead>
                <tbody>${score.events.map((event) => `<tr><td>${event.ruleId}</td><td>${event.subject}</td><td>${event.points}/${event.maxPoints}</td><td>${escapeHtml(event.explanation)}</td></tr>`).join("")}</tbody>
              </table>
            </details>
          </article>`,
          )
          .join("")}
      </section>
    </div>
  `;
}

function renderRules() {
  return `
    <div class="page-shell">
      ${renderPageTitle("计分说明", "1000 分规则", "满分 1000 分，小组赛 500 分，淘汰赛 500 分。所有项目都使用整数计分。")}
      <section class="panel">
        <h2>小组赛：500 分</h2>
        <div class="score-grid">
          <article class="score-card"><h3>小组排名</h3><p>48 支球队，每队排名完全正确 5 分，相差一名 1 分，最多 240 分。</p></article>
          <article class="score-card"><h3>小组前二</h3><p>预测的前二球队实际进入前二，每队 3 分，最多 72 分。</p></article>
          <article class="score-card"><h3>小组第一</h3><p>每个小组第一完全正确 4 分，12 组最多 48 分。</p></article>
          <article class="score-card"><h3>小组第三</h3><p>晋级第三名每队 10 分，淘汰第三名每队 5 分，最好的第三名 20 分，最后一个晋级第三名 20 分，最多 140 分。</p></article>
        </div>
      </section>
      <section class="panel">
        <h2>淘汰赛：500 分</h2>
        <div class="score-grid">
          <article class="score-card"><h3>晋级结果</h3><p>进入 R16 每队 2 分，QF 每队 8 分，SF 每队 16 分，决赛每队 25 分，最多 210 分。</p></article>
          <article class="score-card"><h3>领奖台</h3><p>冠军 75 分，亚军 35 分，季军 40 分，最多 150 分。</p></article>
          <article class="score-card"><h3>路径位置</h3><p>对应场次胜者正确：R32 每场 3 分，R16 每场 5 分，QF 每场 7 分，SF 每场 10 分，三四名决赛 4 分，最多 140 分。</p></article>
        </div>
      </section>
    </div>
  `;
}

function renderPageTitle(eyebrow, title, copy) {
  return `
    <div class="page-title">
      <div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${copy}</p></div>
      <div class="io-row">
        <button class="secondary-button" id="export-state" type="button">导出 JSON</button>
        <label class="secondary-button file-button">导入 JSON<input id="import-state" type="file" accept="application/json" /></label>
      </div>
    </div>
  `;
}

function renderUserTabs() {
  return `<div class="user-tabs">${state.users
    .map((user) => `<button type="button" class="${user.id === activeUserId ? "active" : ""}" data-user="${user.id}">${escapeHtml(user.displayName)}${state.lockedPredictions[user.id] ? " · 已锁定" : ""}</button>`)
    .join("")}</div>`;
}

function renderGroupCard(rankings, group, action) {
  return `
    <article class="group-card">
      <h3>小组 ${group}</h3>
      <div class="rank-list" data-rank-list="${action}" data-group="${group}">
        ${rankings[group]
          .map(
            (teamId, index) => `
            <div class="rank-row draggable-rank" draggable="true" data-action="${action}" data-group="${group}" data-index="${index}" data-team="${teamId}" aria-label="拖动 ${teamId} 调整小组 ${group} 排名">
              <span class="drag-handle" aria-hidden="true">⋮⋮</span>
              ${teamPill(teamId)}
            </div>`,
          )
          .join("")}
      </div>
    </article>
  `;
}

function renderThirdList(entries, action) {
  return `<div class="third-list">${entries
    .map(
      (entry, index) => `
      <div class="${index < 8 ? "third-row qualifies draggable-third" : "third-row draggable-third"}" draggable="true" data-action="${action}" data-index="${index}" aria-label="拖动 ${entry.teamId} 调整小组第三顺序">
        <span class="drag-handle" aria-hidden="true">⋮⋮</span>
        <span class="third-group-letter">${entry.group}</span>
        <span class="third-team-line">${teamPill(entry.teamId)}</span>
      </div>`,
    )
    .join("")}</div>`;
}

function renderBracket(bracket, winnersByMatchNo, action) {
  const left = [
    { matchNo: 74, col: 1, row: 1, span: 2, side: "left", round: "R32" },
    { matchNo: 77, col: 1, row: 3, span: 2, side: "left", round: "R32" },
    { matchNo: 73, col: 1, row: 5, span: 2, side: "left", round: "R32" },
    { matchNo: 75, col: 1, row: 7, span: 2, side: "left", round: "R32" },
    { matchNo: 83, col: 1, row: 9, span: 2, side: "left", round: "R32" },
    { matchNo: 84, col: 1, row: 11, span: 2, side: "left", round: "R32" },
    { matchNo: 81, col: 1, row: 13, span: 2, side: "left", round: "R32" },
    { matchNo: 82, col: 1, row: 15, span: 2, side: "left", round: "R32" },
    { matchNo: 89, col: 2, row: 1, span: 4, side: "left", round: "R16" },
    { matchNo: 90, col: 2, row: 5, span: 4, side: "left", round: "R16" },
    { matchNo: 93, col: 2, row: 9, span: 4, side: "left", round: "R16" },
    { matchNo: 94, col: 2, row: 13, span: 4, side: "left", round: "R16" },
    { matchNo: 97, col: 3, row: 1, span: 8, side: "left", round: "QF" },
    { matchNo: 98, col: 3, row: 9, span: 8, side: "left", round: "QF" },
    { matchNo: 101, col: 4, row: 1, span: 16, side: "left", round: "SF" },
  ];
  const right = [
    { matchNo: 76, col: 9, row: 1, span: 2, side: "right", round: "R32" },
    { matchNo: 78, col: 9, row: 3, span: 2, side: "right", round: "R32" },
    { matchNo: 79, col: 9, row: 5, span: 2, side: "right", round: "R32" },
    { matchNo: 80, col: 9, row: 7, span: 2, side: "right", round: "R32" },
    { matchNo: 86, col: 9, row: 9, span: 2, side: "right", round: "R32" },
    { matchNo: 88, col: 9, row: 11, span: 2, side: "right", round: "R32" },
    { matchNo: 85, col: 9, row: 13, span: 2, side: "right", round: "R32" },
    { matchNo: 87, col: 9, row: 15, span: 2, side: "right", round: "R32" },
    { matchNo: 91, col: 8, row: 1, span: 4, side: "right", round: "R16" },
    { matchNo: 92, col: 8, row: 5, span: 4, side: "right", round: "R16" },
    { matchNo: 95, col: 8, row: 9, span: 4, side: "right", round: "R16" },
    { matchNo: 96, col: 8, row: 13, span: 4, side: "right", round: "R16" },
    { matchNo: 99, col: 7, row: 1, span: 8, side: "right", round: "QF" },
    { matchNo: 100, col: 7, row: 9, span: 8, side: "right", round: "QF" },
    { matchNo: 102, col: 6, row: 1, span: 16, side: "right", round: "SF" },
  ];
  const labels = [
    { text: "32 强", col: 1 },
    { text: "16 强", col: 2 },
    { text: "8 强", col: 3 },
    { text: "半决赛", col: 4 },
    { text: "决赛 / 三四名", col: 5 },
    { text: "半决赛", col: 6 },
    { text: "8 强", col: 7 },
    { text: "16 强", col: 8 },
    { text: "32 强", col: 9 },
  ];
  const final = { matchNo: 104, col: 5, row: 5, span: 6, side: "center", round: "FINAL" };
  const thirdPlace = { matchNo: 103, col: 5, row: 12, span: 4, side: "center", round: "THIRD_PLACE" };
  const slots = [...left, ...right, final, thirdPlace];
  return `
    <div class="bracket-tree" aria-label="淘汰赛树">
      ${renderBracketLines(winnersByMatchNo)}
      ${labels.map((label) => `<div class="bracket-label" style="grid-column:${label.col};">${label.text}</div>`).join("")}
      ${slots.map((slot) => renderBracketNode(bracket.matches[slot.matchNo], winnersByMatchNo, action, slot)).join("")}
    </div>`;
}

function renderBracketNode(match, winnersByMatchNo, action, slot) {
  const winner = winnersByMatchNo[match.matchNo];
  return `<article class="match-card bracket-node ${slot.side} round-${slot.round.toLowerCase()}${winner ? " has-winner" : ""}" data-match-node="${match.matchNo}" style="grid-column:${slot.col}; grid-row:${slot.row + 1} / span ${slot.span};" aria-label="${slot.round} 第 ${match.matchNo} 场">
    ${renderTeamChoice(action, match, match.sideA, winner)}
    ${renderTeamChoice(action, match, match.sideB, winner)}
  </article>`;
}

function renderBracketLines(winnersByMatchNo) {
  const paths = KNOCKOUT_TEMPLATES.flatMap((match) =>
    [match.sideA, match.sideB]
      .filter((side) => side.type === "winnerOf" || side.type === "loserOf")
      .map((side) => ({ from: side.matchNo, to: match.matchNo })),
  )
    .map(({ from, to }) => {
      const active = winnersByMatchNo[from] ? " active" : "";
      return `<path class="bracket-line${active}" data-from="${from}" data-to="${to}" />`;
    })
    .join("");

  return `<svg class="bracket-lines" aria-hidden="true">${paths}</svg>`;
}

function scheduleBracketLinePositioning() {
  positionBracketLines();
  if (typeof requestAnimationFrame === "function") {
    cancelAnimationFrame(bracketLineFrame);
    bracketLineFrame = requestAnimationFrame(positionBracketLines);
  }
  setTimeout(positionBracketLines, 50);
}

function positionBracketLines() {
  document.querySelectorAll(".bracket-tree").forEach((tree) => {
    const svg = tree.querySelector(".bracket-lines");
    if (!svg) return;
    const treeRect = tree.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${treeRect.width} ${treeRect.height}`);

    svg.querySelectorAll(".bracket-line").forEach((path) => {
      const fromNode = tree.querySelector(`[data-match-node="${path.dataset.from}"]`);
      const toNode = tree.querySelector(`[data-match-node="${path.dataset.to}"]`);
      if (!fromNode || !toNode) return;
      path.setAttribute("d", bracketConnectorPath(fromNode, toNode, treeRect));
    });
  });
}

function bracketConnectorPath(fromNode, toNode, treeRect) {
  const fromRect = fromNode.getBoundingClientRect();
  const toRect = toNode.getBoundingClientRect();
  const fromCenterX = fromRect.left + fromRect.width / 2;
  const toCenterX = toRect.left + toRect.width / 2;
  const leftToRight = fromCenterX < toCenterX;
  const fromX = (leftToRight ? fromRect.right : fromRect.left) - treeRect.left;
  const toX = (leftToRight ? toRect.left : toRect.right) - treeRect.left;
  const fromY = fromRect.top + fromRect.height / 2 - treeRect.top;
  const toY = toRect.top + toRect.height / 2 - treeRect.top;
  const midX = fromX + (toX - fromX) / 2;
  return `M ${fromX} ${fromY} H ${midX} V ${toY} H ${toX}`;
}

function renderTeamChoice(action, match, teamId, winner) {
  const selected = Boolean(teamId && winner === teamId);
  return `<button type="button" class="${selected ? "team-choice selected" : "team-choice"}" data-action="${action}" data-match="${match.matchNo}" data-team="${teamId ?? ""}" ${teamId ? "" : "disabled"}>${teamPill(teamId)}</button>`;
}

function teamPill(teamId) {
  if (!teamId) return `<span class="team-pill muted">待定</span>`;
  const flagCode = TEAM_FLAG_CODES[teamId];
  const flag = flagCode
    ? `<img class="flag" src="https://flagcdn.com/${flagCode}.svg" alt="" loading="lazy" />`
    : `<span class="flag fallback" aria-hidden="true">${teamId.slice(0, 2)}</span>`;
  return `<span class="team-pill" title="${escapeHtml(TEAM_NAMES[teamId] ?? teamId)}">${flag}<span class="team-code">${teamId}</span></span>`;
}

function bindCommon() {
  document.querySelectorAll("[data-route-jump]").forEach((button) => {
    button.addEventListener("click", () => {
      route = button.dataset.routeJump;
      render();
    });
  });
  document.querySelector("#export-state")?.addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ app: "world-cup-2026-predictor", schemaVersion: 1, exportedAt: new Date().toISOString(), state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `world-cup-predictor-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  });
  document.querySelector("#import-state")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const parsed = JSON.parse(await file.text());
    if (parsed.app !== "world-cup-2026-predictor" || parsed.schemaVersion !== 1) {
      showErrors(["导入文件不兼容。"]);
      return;
    }
    state = parsed.state;
    adminDraft = state.actualResult ? structuredClone(state.actualResult) : adminDraft;
    render();
  });
}

function bindPrediction() {
  document.querySelectorAll("[data-user]").forEach((button) => button.addEventListener("click", () => {
    activeUserId = button.dataset.user;
    render();
  }));
  document.querySelectorAll("[data-player-name]").forEach((input) => {
    input.addEventListener("change", () => {
      const userId = input.dataset.playerName;
      const displayName = input.value.trim() || userId.toUpperCase();
      state.users = state.users.map((user) => (user.id === userId ? { ...user, displayName } : user));
      if (state.drafts[userId]) state.drafts[userId].displayName = displayName;
      if (state.lockedPredictions[userId]) state.lockedPredictions[userId].displayName = displayName;
      render();
    });
  });
  bindGroupDrag("pred-group");
  bindThirdDrag("pred-third");
  document.querySelectorAll('[data-action="pred-winner"]').forEach((button) => button.addEventListener("click", () => {
    const draft = state.drafts[activeUserId];
    const matchNo = Number(button.dataset.match);
    const teamId = button.dataset.team;
    state.drafts[activeUserId] = { ...draft, winnersByMatchNo: { ...clearDownstreamWinners(draft.winnersByMatchNo, matchNo), [matchNo]: teamId } };
    render();
  }));
  document.querySelector("#save-draft")?.addEventListener("click", () => render());
  document.querySelector("#lock-prediction")?.addEventListener("click", () => {
    const draft = state.drafts[activeUserId];
    const errors = validateDraftForLock(draft);
    if (errors.length) {
      showErrors(errors);
      return;
    }
    const { prediction, version } = lockPrediction(draft, state.lockedPredictions[activeUserId]?.version ?? 0);
    state.lockedPredictions[activeUserId] = prediction;
    state.predictionVersions.push(version);
    render();
  });
}

function bindAdmin() {
  bindGroupDrag("admin-group");
  bindThirdDrag("admin-third");
  document.querySelectorAll('[data-action="admin-winner"]').forEach((button) => button.addEventListener("click", () => {
    const matchNo = Number(button.dataset.match);
    const teamId = button.dataset.team;
    adminDraft.winnersByMatchNo = { ...clearDownstreamWinners(adminDraft.winnersByMatchNo, matchNo), [matchNo]: teamId };
    render();
  }));
  document.querySelector("#clear-admin-winners")?.addEventListener("click", () => {
    adminDraft.winnersByMatchNo = {};
    render();
  });
  document.querySelector("#save-actual")?.addEventListener("click", () => {
    adminDraft.correctionReason = document.querySelector("#correction-reason")?.value ?? "";
    const result = saveActualResult({
      groupRankings: adminDraft.groupRankings,
      thirdPlaceOrder: adminDraft.thirdPlaceOrder,
      winnersByMatchNo: adminDraft.winnersByMatchNo,
      previousVersion: state.actualResult?.version,
      correctionReason: adminDraft.correctionReason,
    });
    const errors = validateActualResult(result.actual);
    if (errors.length) {
      showErrors(errors);
      return;
    }
    state.actualResult = result.actual;
    state.actualResultVersions.push(result.version);
    adminDraft = structuredClone(result.actual);
    render();
  });
}

function bindGroupDrag(action) {
  document.querySelectorAll(`.draggable-rank[data-action="${action}"]`).forEach((row) => {
    row.addEventListener("dragstart", (event) => {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", JSON.stringify({ action, group: row.dataset.group, index: Number(row.dataset.index) }));
      row.classList.add("dragging");
    });
    row.addEventListener("dragend", () => {
      document.querySelectorAll(".draggable-rank").forEach((item) => item.classList.remove("dragging", "drag-over"));
    });
    row.addEventListener("dragover", (event) => {
      event.preventDefault();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => {
      row.classList.remove("drag-over");
    });
    row.addEventListener("drop", (event) => {
      event.preventDefault();
      row.classList.remove("drag-over");
      const payload = JSON.parse(event.dataTransfer.getData("text/plain") || "{}");
      if (payload.action !== action || payload.group !== row.dataset.group) return;
      moveGroupRanking(action, payload.group, Number(payload.index), Number(row.dataset.index));
      render();
    });
  });
}

function bindThirdDrag(action) {
  document.querySelectorAll(`.draggable-third[data-action="${action}"]`).forEach((row) => {
    row.addEventListener("dragstart", (event) => {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", JSON.stringify({ action, index: Number(row.dataset.index) }));
      row.classList.add("dragging");
    });
    row.addEventListener("dragend", () => {
      document.querySelectorAll(".draggable-third").forEach((item) => item.classList.remove("dragging", "drag-over"));
    });
    row.addEventListener("dragover", (event) => {
      event.preventDefault();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => {
      row.classList.remove("drag-over");
    });
    row.addEventListener("drop", (event) => {
      event.preventDefault();
      row.classList.remove("drag-over");
      const payload = JSON.parse(event.dataTransfer.getData("text/plain") || "{}");
      if (payload.action !== action) return;
      moveThirdRanking(action, Number(payload.index), Number(row.dataset.index));
      render();
    });
  });
}

function moveGroupRanking(action, group, fromIndex, toIndex) {
  if (!group || Number.isNaN(fromIndex) || Number.isNaN(toIndex) || fromIndex === toIndex) return;
  if (action === "pred-group") {
    const draft = state.drafts[activeUserId];
    const ranking = reorder(draft.groupRankings[group], fromIndex, toIndex);
    state.drafts[activeUserId] = refreshDraftThirdPlaces({ ...draft, groupRankings: { ...draft.groupRankings, [group]: ranking }, winnersByMatchNo: {} });
    return;
  }

  const ranking = reorder(adminDraft.groupRankings[group], fromIndex, toIndex);
  adminDraft.groupRankings = { ...adminDraft.groupRankings, [group]: ranking };
  adminDraft.thirdPlaceOrder = GROUP_LETTERS.map((g) => ({ group: g, teamId: adminDraft.groupRankings[g][2] }));
  adminDraft.winnersByMatchNo = {};
}

function moveThirdRanking(action, fromIndex, toIndex) {
  if (Number.isNaN(fromIndex) || Number.isNaN(toIndex) || fromIndex === toIndex) return;
  if (action === "pred-third") {
    const draft = state.drafts[activeUserId];
    state.drafts[activeUserId] = { ...draft, thirdPlaceOrder: reorder(draft.thirdPlaceOrder, fromIndex, toIndex), winnersByMatchNo: {} };
    return;
  }

  adminDraft.thirdPlaceOrder = reorder(adminDraft.thirdPlaceOrder, fromIndex, toIndex);
  adminDraft.winnersByMatchNo = {};
}

function reorder(items, fromIndex, toIndex) {
  const next = [...items];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

function showErrors(errors) {
  const target = document.querySelector("#errors");
  if (!target) return;
  target.innerHTML = `<div class="error-list"><strong>请先修复这些项目：</strong><ul>${errors.map((error) => `<li>${escapeHtml(error)}</li>`).join("")}</ul></div>`;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const initial = createInitialState();
    const parsed = JSON.parse(raw);
    return migrateDefaultDisplayNames({
      ...initial,
      ...parsed,
      drafts: { ...initial.drafts, ...(parsed.drafts ?? {}) },
      lockedPredictions: parsed.lockedPredictions ?? {},
      predictionVersions: parsed.predictionVersions ?? [],
      actualResultVersions: parsed.actualResultVersions ?? [],
    });
  } catch {
    return createInitialState();
  }
}

function migrateDefaultDisplayNames(savedState) {
  const defaultNameById = Object.fromEntries(DEFAULT_USERS.map((user) => [user.id, user.displayName]));
  const shouldMigrate = (id, displayName) => !displayName || displayName === LEGACY_DEFAULT_DISPLAY_NAMES[id];
  const nextName = (id, displayName) => (shouldMigrate(id, displayName) ? defaultNameById[id] ?? displayName : displayName);
  const users = savedState.users.map((user) => ({ ...user, displayName: nextName(user.id, user.displayName) }));
  const drafts = Object.fromEntries(
    Object.entries(savedState.drafts).map(([id, draft]) => [id, { ...draft, displayName: nextName(id, draft.displayName) }]),
  );
  const lockedPredictions = Object.fromEntries(
    Object.entries(savedState.lockedPredictions).map(([id, prediction]) => [id, { ...prediction, displayName: nextName(id, prediction.displayName) }]),
  );
  return { ...savedState, users, drafts, lockedPredictions };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
