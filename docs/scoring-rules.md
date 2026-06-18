# Scoring Rules

MVP score is the original prediction game only:

```text
finalScore = groupStageScore + knockoutOriginalScore
```

Maximum score is 1000.

## Group Stage: 500

- Team rank accuracy: 48 teams x 5 = 240.
  - Exact rank: 5.
  - Off by one: 1.
  - Off by two or more: 0.
- Top-two identity: 24 teams x 3 = 72.
- Group winner: 12 groups x 4 = 48.
- Best third-place module: 140.
  - Correct advancing third-place team: 8 x 10 = 80.
  - Correct eliminated third-place team: 4 x 5 = 20.
  - Exact best third-place team: 20.
  - Exact 8th-best advancing third-place team: 20.

## Knockout Original: 500

- Progress score: 360.
  - Reaches R16: 16 x 2 = 32.
  - Reaches QF: 8 x 8 = 64.
  - Reaches SF: 4 x 16 = 64.
  - Reaches final: 2 x 25 = 50.
  - Champion: 75.
  - Runner-up: 35.
  - Third place: 40.
- Path position score: 140.
  - R32 exact match winner: 16 x 3 = 48.
  - R16 exact match winner: 8 x 5 = 40.
  - QF exact match winner: 4 x 7 = 28.
  - SF exact match winner: 2 x 10 = 20.
  - M103 third-place playoff winner: 1 x 4 = 4.

M104 final has no path-position points because champion and runner-up are already scored.

## Deferred Phase Two

These are documented but not included in MVP totals:

- Bonus.
- Betting.
- Double cards.
- Buy-in / repick.
- Route adoption.
- Protection card.
- Audit log page.
