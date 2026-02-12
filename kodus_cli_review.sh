#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KEY_FILE="${ROOT_DIR}/kodus_cli_key.env"
API_URL="${KODUS_API_URL:-http://localhost:3331}"

mode="working"
if [[ "${1:-}" == "--staged" ]]; then
  mode="staged"
fi

if [[ ! -f "$KEY_FILE" ]]; then
  echo "Missing ${KEY_FILE}. Run setup to create a CLI key." >&2
  exit 1
fi

CLI_KEY="$(cut -d= -f2- "$KEY_FILE")"
if [[ -z "$CLI_KEY" ]]; then
  echo "CLI key is empty in ${KEY_FILE}." >&2
  exit 1
fi

if ! command -v git >/dev/null 2>&1; then
  echo "git is required." >&2
  exit 1
fi

if [[ "$mode" == "staged" ]]; then
  DIFF="$(git diff --cached --no-color)"
else
  DIFF="$(git diff --no-color HEAD)"
fi

if [[ -z "$DIFF" ]]; then
  echo "No diff to review." >&2
  exit 0
fi

USER_EMAIL="$(git config user.email || true)"
if [[ -z "$USER_EMAIL" ]]; then
  USER_EMAIL="local@kodus.ai"
fi

GIT_REMOTE="$(git remote get-url origin 2>/dev/null || true)"
BRANCH="$(git branch --show-current 2>/dev/null || true)"
COMMIT_SHA="$(git rev-parse HEAD 2>/dev/null || true)"

PAYLOAD="$(KODUS_DIFF="$DIFF" \
KODUS_USER_EMAIL="$USER_EMAIL" \
KODUS_GIT_REMOTE="$GIT_REMOTE" \
KODUS_BRANCH="$BRANCH" \
KODUS_COMMIT_SHA="$COMMIT_SHA" \
python3 - <<'PY'
import json
import os

diff = os.environ["KODUS_DIFF"]
user_email = os.environ.get("KODUS_USER_EMAIL", "")
git_remote = os.environ.get("KODUS_GIT_REMOTE", "")
branch = os.environ.get("KODUS_BRANCH", "")
commit_sha = os.environ.get("KODUS_COMMIT_SHA", "")

body = {
    "diff": diff,
    "userEmail": user_email,
    "cliVersion": "local",
}
if git_remote:
    body["gitRemote"] = git_remote
if branch:
    body["branch"] = branch
if commit_sha:
    body["commitSha"] = commit_sha

print(json.dumps(body))
PY
)"

echo "$PAYLOAD" | \
  curl -sS -X POST "${API_URL}/cli/review" \
    -H "X-Team-Key: ${CLI_KEY}" \
    -H "Content-Type: application/json" \
    --data-binary @- \
  | python3 -m json.tool
