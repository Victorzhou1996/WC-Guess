# 2026 World Cup Predictor MVP

Local-first 4-player predictor and automatic scoring app.

## Run

The runnable MVP is the zero-dependency static app. Best option:

```bash
python3 -m http.server 8000
```

Open:

```text
http://localhost:8000/
```

The app stores data in browser localStorage and supports JSON export/import.

You can also open `index.html` directly in Safari/Finder. The direct-file mode uses `src/static/bundle.js`, generated from the source modules.

## What Is Implemented

- Four default local players.
- Prediction entry:
  - group rankings
  - strict third-place ordering
  - generated R32 bracket
  - complete knockout winner picks
  - locked immutable snapshots with hashes and data versions
- Admin actual results:
  - official group rankings
  - strict third-place ordering
  - actual knockout winners
  - versioned result corrections
- Leaderboard:
  - group stage score out of 500
  - knockout original score out of 500
  - MVP total out of 1000
  - expandable ScoreEvent explanations
- Static FIFA 2026 Annex C third-place matrix with all 495 rows.
- Dark dashboard UI with consistent circular SVG flags from FlagCDN. If the network is unavailable, team codes remain visible.

## Verify

Use the bundled Codex Node runtime:

```bash
/Users/yunke/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node scripts/test-static.mjs
```

Rebuild the direct-file bundle after editing JS:

```bash
/Users/yunke/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node scripts/build-static-bundle.mjs
```

Expected output:

```text
static MVP tests passed
```

## Notes

The repo also contains a TypeScript/Next-oriented skeleton under `src/app`, `src/lib`, and `src/types`. The current environment does not include `npm`, so the static app is the verified runnable MVP. The TypeScript files preserve the intended migration shape for a future packaged web app.
