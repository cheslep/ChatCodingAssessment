#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

cd "$ROOT_DIR"
source .venv/bin/activate

cd "$ROOT_DIR/backend"
pytest -q

cd "$ROOT_DIR/frontend"
npm run test
