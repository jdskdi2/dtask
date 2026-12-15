#!/usr/bin/env bash
# Read-only readiness check for the dtask verify skill.
# Creates and removes its own temp data dir; never touches ./projects.
set -eu

cd "$(dirname "$0")/../../../.."

node --version >/dev/null
test -x node_modules/.bin/tsx || npx tsx --version >/dev/null

if ! npx tsx src/cli/index.ts --help >/dev/null 2>&1; then
  echo "DOCTOR FAIL: dtask --help did not exit 0" >&2
  exit 1
fi

VERIFY_TMP="$(mktemp -d)"
trap 'rm -rf "$VERIFY_TMP"' EXIT

OUT="$(DTASK_PROJECTS_DIR="$VERIFY_TMP/data" npx tsx src/cli/index.ts project list)"
case "$OUT" in
  *"No projects found."*) ;;
  *) echo "DOCTOR FAIL: expected 'No projects found.' in fresh dir, got: $OUT" >&2; exit 1 ;;
esac

test -d "$VERIFY_TMP/data"
echo "DOCTOR OK: dtask CLI runs and DTASK_PROJECTS_DIR isolation works ($VERIFY_TMP/data)"
