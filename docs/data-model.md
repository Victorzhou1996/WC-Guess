# Data Model

The static MVP stores data in browser localStorage and supports JSON export/import.

## Main Records

- `users`: four local player records.
- `drafts`: mutable prediction drafts.
- `lockedPredictions`: immutable scoring snapshots keyed by user.
- `predictionVersions`: append-only lock history.
- `actualResult`: latest admin result version.
- `actualResultVersions`: append-only result-entry and correction history.

## Locked Prediction Snapshot

Each lock stores:

- `groupRankings`
- `thirdPlaceOrder`
- `winnersByMatchNo`
- `advancingThirdGroupsKey`
- `thirdAssignment`
- `resolvedBracketSnapshot`
- `rulesetVersion`
- `teamsVersion`
- `bracketTemplateVersion`
- `thirdPlaceMatrixVersion`
- `predictionHash`
- `version`

## Actual Result Version

Each admin save stores the same bracket-derived artifacts plus `resultHash`, `version`, and optional `correctionReason`.

## Source Of Truth

Scores are derived from locked predictions plus the latest actual result. `finalScore` is a computed projection, not source data.
