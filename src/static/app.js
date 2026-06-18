import { GROUP_LETTERS, GROUPS, SCORING_MATCH_NOS, TEAM_FLAG_CODES, TEAM_NAMES } from "./data.js";
import {
  buildFullBracketFromWinners,
  buildLeaderboard,
  clearDownstreamWinners,
  createInitialState,
  lockPrediction,
  refreshDraftThirdPlaces,
  saveActualResult,
  validateActualResult,
  validateDraftForLock,
} from "./core.js";

const STORAGE_KEY = "world-cup-2026-predictor-state-v1";
let state = loadState();
let route = "home";
let activeUserId = state.users[0]?.id ?? "u1";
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
  else app.innerHTML = renderHome();
  bindCommon();
  if (route === "prediction") bindPrediction();
  if (route === "admin") bindAdmin();
}

function renderHome() {
  return `
    <div class="page-shell">
      <section class="hero-panel">
        <div class="hero-kicker"><span class="live-dot"></span> Local MVP · 4 players · base score 900</div>
        <h1>2026 World Cup prediction control room</h1>
        <p class="hero-copy">Lock four friend-group brackets, enter official results, and audit every point from a dark, match-night dashboard.</p>
        <div class="hero-actions">
          <button class="primary-button" data-route-jump="prediction" type="button">Start predictions</button>
          <button class="secondary-button" data-route-jump="leaderboard" type="button">View leaderboard</button>
        </div>
      </section>
      <section class="feature-grid">
        <article><h2>Locked snapshots</h2><p>Each prediction stores original inputs, generated bracket, version data, and a stable hash.</p></article>
        <article><h2>Local storage</h2><p>Everything stays in this browser, with JSON export/import for backup.</p></article>
        <article><h2>Explainable scoring</h2><p>Group 400 and knockout 500 are aggregated from auditable ScoreEvent rows.</p></article>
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
      ${renderPageTitle("Prediction entry", "Submit and lock predictions", "Use one tab per player. Changing group or third-place order clears downstream knockout picks so the bracket stays legal.")}
      ${renderUserTabs()}
      <section class="panel compact-panel">
        <h2>Player names</h2>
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
      ${locked ? `<div class="notice">Locked version ${locked.version}, hash ${locked.predictionHash}. Locking again before the deadline creates a new immutable version.</div>` : ""}
      <div id="errors"></div>
      <section class="panel">
        <h2>1. Group rankings and best third-place order</h2>
        <div class="group-stage-board">
          <div class="group-grid">${GROUP_LETTERS.map((group) => renderGroupCard(draft.groupRankings, group, "pred-group")).join("")}</div>
          <section class="third-place-board">
            <h3>Best third-place order</h3>
            ${renderThirdList(draft.thirdPlaceOrder, "pred-third")}
          </section>
        </div>
      </section>
      <section class="panel">
        <h2>2. Knockout bracket</h2>
        ${renderBracket(bracket, draft.winnersByMatchNo, "pred-winner")}
      </section>
      <div class="actions">
        <button class="secondary-button" type="button" id="save-draft">Save draft</button>
        <button class="primary-button" type="button" id="lock-prediction">Lock prediction</button>
      </div>
    </div>
  `;
}

function renderAdmin() {
  const bracket = buildFullBracketFromWinners(adminDraft.groupRankings, adminDraft.thirdPlaceOrder, adminDraft.winnersByMatchNo);
  return `
    <div class="page-shell">
      ${renderPageTitle("Admin results", "Enter actual results", "Record official rankings, strict third-place order, and knockout winners. Each save creates a result version.")}
      ${state.actualResult ? `<div class="notice">Current actual version ${state.actualResult.version}, hash ${state.actualResult.resultHash}.</div>` : ""}
      <div id="errors"></div>
      <section class="panel">
        <h2>Official group rankings and third-place order</h2>
        <div class="group-stage-board">
          <div class="group-grid">${GROUP_LETTERS.map((group) => renderGroupCard(adminDraft.groupRankings, group, "admin-group")).join("")}</div>
          <section class="third-place-board">
            <h3>Best third-place order</h3>
            ${renderThirdList(adminDraft.thirdPlaceOrder, "admin-third")}
          </section>
        </div>
      </section>
      <section class="panel">
        <h2>Actual knockout winners</h2>
        ${renderBracket(bracket, adminDraft.winnersByMatchNo, "admin-winner")}
      </section>
      <section class="panel">
        <h2>Correction note</h2>
        <textarea id="correction-reason" placeholder="Optional result entry or correction reason">${escapeHtml(adminDraft.correctionReason ?? "")}</textarea>
        <div class="actions">
          <button class="secondary-button" type="button" id="clear-admin-winners">Clear winners</button>
          <button class="primary-button" type="button" id="save-actual">Save actual version</button>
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
      ${renderPageTitle("Leaderboard", "Scores and breakdown", "Final MVP score is group stage plus original knockout score. Bonus, betting and buy-in remain zero.")}
      ${!state.actualResult ? `<div class="notice">No actual result has been saved yet. Use Admin to enter results before scoring.</div>` : ""}
      ${predictions.length === 0 ? `<div class="notice">No locked predictions yet.</div>` : ""}
      <section class="score-grid">
        <article class="score-card"><span class="badge">locked predictions</span><div class="score-number">${predictions.length}/4</div></article>
        <article class="score-card"><span class="badge">actual versions</span><div class="score-number">${state.actualResultVersions.length}</div></article>
        <article class="score-card"><span class="badge">MVP max</span><div class="score-number">900</div></article>
      </section>
      <section>
        ${leaderboard
          .map(
            (score, index) => `
          <article class="leaderboard-row">
            <div class="leaderboard-main">
              <strong>#${index + 1}</strong>
              <div><strong>${escapeHtml(score.displayName)}</strong>${score.invariants.length ? `<span class="badge warn">check invariants</span>` : ""}</div>
              <div><div class="score-number">${score.finalScore}</div><div class="score-small">total</div></div>
              <div><div class="score-small">${score.groupStageScore.total}</div><div class="score-small">group</div></div>
              <div><div class="score-small">${score.knockoutOriginalScore.total}</div><div class="score-small">knockout</div></div>
              <div><div class="score-small">0</div><div class="score-small">bonus</div></div>
            </div>
            <details>
              <summary>Score breakdown</summary>
              <div class="score-grid">
                <div class="score-card"><h3>Group stage</h3><p>Rank ${score.groupStageScore.teamRankScore} · top two ${score.groupStageScore.topTwoIdentityScore} · winners ${score.groupStageScore.groupWinnerBonusScore} · third ${score.groupStageScore.bestThirdScore}</p></div>
                <div class="score-card"><h3>Knockout</h3><p>Progress ${score.knockoutOriginalScore.progressScore} · path ${score.knockoutOriginalScore.pathPositionScore}</p></div>
              </div>
              <table class="event-table">
                <thead><tr><th>Rule</th><th>Subject</th><th>Points</th><th>Explanation</th></tr></thead>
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

function renderPageTitle(eyebrow, title, copy) {
  return `
    <div class="page-title">
      <div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p>${copy}</p></div>
      <div class="io-row">
        <button class="secondary-button" id="export-state" type="button">Export JSON</button>
        <label class="secondary-button file-button">Import JSON<input id="import-state" type="file" accept="application/json" /></label>
      </div>
    </div>
  `;
}

function renderUserTabs() {
  return `<div class="user-tabs">${state.users
    .map((user) => `<button type="button" class="${user.id === activeUserId ? "active" : ""}" data-user="${user.id}">${escapeHtml(user.displayName)}${state.lockedPredictions[user.id] ? " · locked" : ""}</button>`)
    .join("")}</div>`;
}

function renderGroupCard(rankings, group, action) {
  return `
    <article class="group-card">
      <h3>Group ${group}</h3>
      <div class="rank-list" data-rank-list="${action}" data-group="${group}">
        ${rankings[group]
          .map(
            (teamId, index) => `
            <div class="rank-row draggable-rank" draggable="true" data-action="${action}" data-group="${group}" data-index="${index}" data-team="${teamId}" aria-label="Drag ${teamId} to reorder Group ${group}">
              <span class="drag-handle" aria-hidden="true">⋮⋮</span>
              <span class="rank-number">${index + 1}</span>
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
      <div class="${index < 8 ? "third-row qualifies draggable-third" : "third-row draggable-third"}" draggable="true" data-action="${action}" data-index="${index}" aria-label="Drag ${entry.teamId} to reorder third-place list">
        <span class="drag-handle" aria-hidden="true">⋮⋮</span>
        <span class="rank-number">${index + 1}</span>
        <span class="third-team-line">${teamPill(entry.teamId)} <span class="badge">3${entry.group}</span></span>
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
    { text: "Round of 32", col: 1 },
    { text: "Round of 16", col: 2 },
    { text: "Quarterfinal", col: 3 },
    { text: "Semifinal", col: 4 },
    { text: "Final", col: 5 },
    { text: "Semifinal", col: 6 },
    { text: "Quarterfinal", col: 7 },
    { text: "Round of 16", col: 8 },
    { text: "Round of 32", col: 9 },
  ];
  return `
    <div class="bracket-tree" aria-label="Knockout bracket tree">
      ${labels.map((label) => `<div class="bracket-label" style="grid-column:${label.col};">${label.text}</div>`).join("")}
      ${[...left, ...right].map((slot) => renderBracketNode(bracket.matches[slot.matchNo], winnersByMatchNo, action, slot)).join("")}
      ${renderBracketNode(bracket.matches[104], winnersByMatchNo, action, { matchNo: 104, col: 5, row: 1, span: 16, side: "center", round: "FINAL" })}
    </div>`;
}

function renderBracketNode(match, winnersByMatchNo, action, slot) {
  const winner = winnersByMatchNo[match.matchNo];
  return `<article class="match-card bracket-node ${slot.side} round-${slot.round.toLowerCase()}" style="grid-column:${slot.col}; grid-row:${slot.row + 1} / span ${slot.span};">
    <div class="match-topline"><span>${slot.round}</span><span>M${match.matchNo}</span></div>
    ${renderTeamChoice(action, match, match.sideA, winner)}
    ${renderTeamChoice(action, match, match.sideB, winner)}
  </article>`;
}

function renderTeamChoice(action, match, teamId, winner) {
  return `<button type="button" class="${winner === teamId ? "team-choice selected" : "team-choice"}" data-action="${action}" data-match="${match.matchNo}" data-team="${teamId ?? ""}" ${teamId ? "" : "disabled"}>${teamPill(teamId)}</button>`;
}

function teamPill(teamId) {
  if (!teamId) return `<span class="team-pill muted">TBD</span>`;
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
      showErrors(["Import file is not compatible."]);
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
  target.innerHTML = `<div class="error-list"><strong>Fix these items:</strong><ul>${errors.map((error) => `<li>${escapeHtml(error)}</li>`).join("")}</ul></div>`;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    return { ...createInitialState(), ...JSON.parse(raw) };
  } catch {
    return createInitialState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
