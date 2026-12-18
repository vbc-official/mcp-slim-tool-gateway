#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

ACTION="${1:-audit}"
INPUT_FILE="${2:-${ROOT_DIR}/templates/sample-bloated-mcp-tools.json}"

PYTHON_BIN="${PYTHON_BIN:-python3}"
if ! command -v "${PYTHON_BIN}" >/dev/null 2>&1; then
  PYTHON_BIN="python"
fi

case "${ACTION}" in
  audit)
    "${PYTHON_BIN}" "${SCRIPT_DIR}/mcp_token_auditor.py" --input "${INPUT_FILE}"
    ;;
  minify)
    node "${SCRIPT_DIR}/schema_minifier.ts" --input "${INPUT_FILE}"
    ;;
  profile)
    PROFILE_NAME="${3:-minimal}"
    node "${SCRIPT_DIR}/profile_switcher.js" --input "${ROOT_DIR}/templates/task-profiles.json" --profile "${PROFILE_NAME}"
    ;;
  *)
    echo "Usage: $0 {audit|minify|profile} [input_file] [profile_name]" >&2
    exit 1
    ;;
esac
