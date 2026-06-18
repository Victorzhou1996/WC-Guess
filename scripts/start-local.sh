#!/bin/sh
set -eu

ROOT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
PORT="${1:-8000}"

cd "$ROOT_DIR"
exec python3 -m http.server "$PORT"
