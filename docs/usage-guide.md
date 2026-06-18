# 2026 World Cup Predictor MVP Usage Guide

This MVP is local-first and built for 4 players.

## Run Locally

Use a local static server from the project root:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000/
```

Direct `file://` opening is not recommended because the app uses ES modules.

## Prediction Flow

1. Open `Prediction`.
2. Select one of the four player tabs.
3. Move teams up/down in each group until the predicted final ranking is correct.
4. Move the 12 third-place teams into strict order. The top 8 advance.
5. Pick every knockout winner, including the M103 third-place playoff and M104 final.
6. Click `提交并锁定预测`.

Locking stores an immutable snapshot with:

- Original group rankings.
- Original third-place order.
- Original match winners.
- Generated third-place matrix assignment.
- Generated bracket snapshot.
- Rules/data versions.
- Stable prediction hash.

Locking again creates a new version, so pre-deadline edits remain auditable.

## Admin Results Flow

1. Open `Admin`.
2. Enter official group rankings.
3. Enter official third-place order.
4. Pick actual knockout winners as matches complete.
5. Add an optional correction note.
6. Click `保存真实赛果版本`.

Every save creates a new actual result version. Score recalculation uses the latest saved actual result and never mutates locked predictions.

## Leaderboard

Open `Leaderboard` after at least one locked prediction and one actual result version exist.

MVP total:

```text
finalScore = groupStageScore + knockoutOriginalScore
```

Maximum score:

```text
500 + 500 = 1000
```

Each player row can be expanded to see the `ScoreEvent` rows that explain each awarded or missed point.

## Backup And Transfer

Use `导出 JSON` to save all users, drafts, locked predictions, versions, and actual results.

Use `导入 JSON` to restore the state in another browser or after clearing local storage.

## ST Simulator

The Straits Times simulator can be used as a reference or manual-entry aid, but this app does not fetch from it at runtime.

If a player sends an ST link, screenshot, or notes, manually enter the same group rankings, third-place order, and knockout winners in this local app before locking.
