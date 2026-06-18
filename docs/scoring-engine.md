# Scoring Engine

The scoring engine is pure and replayable.

Primary module:

```text
src/static/core.js
```

Important functions:

- `buildThirdPlaceOrder`
- `buildFullBracketFromWinners`
- `deriveStageSets`
- `scoreGroupStageEvents`
- `scoreKnockoutEvents`
- `calculateFinalScore`

## Explainability

Every awarded or missed score line is represented by a `ScoreEvent`:

- `id`
- `userId`
- `category`
- `ruleId`
- `subject`
- `points`
- `maxPoints`
- `outcome`
- `formula`
- `explanation`

Category totals are aggregated from `ScoreEvent[]`.

## Invariants

- Group score must not exceed 500.
- Knockout original score must not exceed 500.
- MVP total must not exceed 1000.
- Bonus remains zero in MVP.
