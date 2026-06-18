# Simulator Logic

The app mirrors the FIFA/ST bracket logic locally.

## Static Inputs

- 12 groups A-L.
- Top 2 from every group advance.
- Top 8 third-place teams advance.
- Third-place assignment uses a static 495-row matrix.

Runtime code does not fetch The Straits Times page, FIFA pages, Wikipedia, or any external bundle.

## Third-Place Matrix

`src/static/thirdPlaceMatrix.js` contains all 495 combinations from the FIFA 2026 Annex C table as a static object.

Known pinned rows:

```js
EFGHIJKL: { 79: "E", 85: "J", 81: "I", 74: "F", 82: "H", 77: "G", 87: "L", 80: "K" }
ABCDEFGH: { 79: "H", 85: "G", 81: "B", 74: "C", 82: "A", 77: "F", 87: "D", 80: "E" }
```

Missing matrix rows fail loudly.

## Fixed Paths

- R32: M73-M88.
- R16: M89-M96.
- QF: M97-M100.
- SF: M101-M102.
- Third-place: M103, predicted and scored.
- Final: M104.

Changing any earlier winner clears downstream picks so illegal bracket states are not silently kept.
