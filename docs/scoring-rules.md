# Scoring Rules

MVP score is the original prediction game only:

```text
finalScore = groupStageScore + knockoutOriginalScore
```

Maximum score is 900.

## Group Stage: 400

- Team rank accuracy: 48 teams x 4 = 192.
  - Exact rank: 4.
  - Off by one: 1.
  - Off by two or more: 0.
- Top-two identity: 24 teams x 4 = 96.
- Group winner: 12 groups x 4 = 48.
- Best third-place module: 64.
  - Correct advancing third-place team: 8 x 5 = 40.
  - Correct eliminated third-place team: 4 x 3 = 12.
  - Exact 8th-place third-place cutline team: 12.

## Knockout Original: 500

- Progress score: 392.
  - Reaches R16: 16 x 5 = 80.
  - Reaches QF: 8 x 10 = 80.
  - Reaches SF: 4 x 18 = 72.
  - Reaches final: 2 x 30 = 60.
  - Champion: 70.
  - Runner-up: 30.
- Path position score: 108.
  - R32 exact match winner: 16 x 2 = 32.
  - R16 exact match winner: 8 x 4 = 32.
  - QF exact match winner: 4 x 6 = 24.
  - SF exact match winner: 2 x 10 = 20.

M103 third-place playoff does not score in MVP. M104 final has no path-position points because champion and runner-up are already scored.

## Deferred Phase Two

These are documented but not included in MVP totals:

- Bonus.
- Betting.
- Double cards.
- Buy-in / repick.
- Route adoption.
- Protection card.
- Audit log page.
