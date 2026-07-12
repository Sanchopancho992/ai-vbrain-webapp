#!/usr/bin/env bash
# -----------------------------------------------------------------------------
# End-to-end smoke test for the AI-vBrain backend, driven entirely over HTTP with
# curl + a cookie jar. Walks the real user flow: register -> login -> upload T1 ->
# process -> predict T2 -> fetch the result NIfTI. Assumes the stack is up in mock
# mode (`docker compose up`) so no GPU/models are needed.
#
# Usage:
#   scripts/smoke.sh                       # uses http://localhost:8000 + bundled sample
#   BASE=http://localhost:8000 NIFTI=/path/to/T1.nii.gz scripts/smoke.sh
# -----------------------------------------------------------------------------
set -euo pipefail

BASE="${BASE:-http://localhost:8000}"
NIFTI="${NIFTI:-apps/frontend/public/samples/demo_brain.nii.gz}"
EMAIL="${EMAIL:-smoke_$(date +%s)@example.com}"
PASSWORD="${PASSWORD:-smoketest123}"
JAR="$(mktemp)"
POLL_INTERVAL="${POLL_INTERVAL:-3}"
POLL_MAX="${POLL_MAX:-100}"

say() { printf '\n=== %s ===\n' "$1"; }
fail() { printf 'SMOKE FAIL: %s\n' "$1" >&2; exit 1; }

[ -f "$NIFTI" ] || fail "sample NIfTI not found at $NIFTI (run from repo root)"

say "Register $EMAIL"
curl -sf -c "$JAR" -b "$JAR" -X POST "$BASE/api/register" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "username=$EMAIL" --data-urlencode "password=$PASSWORD" \
  >/dev/null || echo "(register returned non-2xx; user may already exist, continuing)"

say "Login"
curl -sf -c "$JAR" -b "$JAR" -X POST "$BASE/api/login" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  --data-urlencode "username=$EMAIL" --data-urlencode "password=$PASSWORD" \
  >/dev/null || fail "login failed"

say "Whoami"
curl -sf -c "$JAR" -b "$JAR" "$BASE/api/auth/me" >/dev/null || fail "auth/me failed"

say "Upload T1 ($NIFTI)"
curl -sf -c "$JAR" -b "$JAR" -X POST \
  "$BASE/api/scanner/displayrooms/upload-nifti?patient_name=Smoke&scan_date=2026-01-01" \
  -F "file=@$NIFTI" >/dev/null || fail "upload failed"

poll_task() {
  local task_id="$1" i=0 status=""
  while [ "$i" -lt "$POLL_MAX" ]; do
    status="$(curl -sf -c "$JAR" -b "$JAR" "$BASE/api/process/result/$task_id" || true)"
    echo "$status" | grep -qiE '"status"\s*:\s*"(completed|success)"' && return 0
    echo "$status" | grep -qiE '"status"\s*:\s*"(failed|failure|error)"' && fail "task $task_id failed: $status"
    sleep "$POLL_INTERVAL"; i=$((i+1))
  done
  fail "task $task_id timed out"
}

say "Process (ANTs preprocess)"
PROC="$(curl -sf -c "$JAR" -b "$JAR" "$BASE/api/scanner/displayrooms/process-nifti")"
TASK_ID="$(echo "$PROC" | grep -oE '"task_id"\s*:\s*"[^"]+"' | head -1 | grep -oE '[^"]+$')"
[ -n "${TASK_ID:-}" ] || fail "no task_id from process-nifti: $PROC"
poll_task "$TASK_ID"
echo "process completed."

say "Predict T2"
PRED="$(curl -sf -c "$JAR" -b "$JAR" -X POST "$BASE/api/predict/t2")"
PTASK="$(echo "$PRED" | grep -oE '"task_id"\s*:\s*"[^"]+"' | head -1 | grep -oE '[^"]+$')"
[ -n "${PTASK:-}" ] || fail "no task_id from predict/t2: $PRED"
poll_task "$PTASK"
echo "predict completed."

say "Fetch predicted T2 NIfTI"
OUT="$(mktemp)"
curl -sf -c "$JAR" -b "$JAR" "$BASE/api/scanner/displayrooms/get-nifti?file_type=T2" -o "$OUT" \
  || fail "get-nifti failed"
SIZE="$(wc -c < "$OUT")"
[ "$SIZE" -gt 300 ] || fail "get-nifti returned suspiciously small file ($SIZE bytes)"
echo "got T2 NIfTI: $SIZE bytes"

printf '\nSMOKE PASS: full upload -> process -> predict -> view flow works.\n'
