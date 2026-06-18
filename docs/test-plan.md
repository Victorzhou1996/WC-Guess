# Test Plan

Zero-dependency test runner:

```bash
/Users/yunke/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node scripts/test-static.mjs
```

Covered now:

- Matrix has 495 rows.
- Matrix sample rows `EFGHIJKL` and `ABCDEFGH`.
- Perfect group prediction = 500.
- Perfect knockout original prediction = 500.
- Perfect base prediction = 1000.
- R16 fixed path examples.
- Locked prediction and actual result structures can be generated.

Recommended next tests:

- Invalid group duplicate rejection.
- Invalid third-place order rejection.
- Invalid knockout winner rejection.
- Result correction recalculates leaderboard.
- Four distinct players with four distinct predictions.
- Import/export round trip.
