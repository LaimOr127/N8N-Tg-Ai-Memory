#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
KEY_FILE="${ROOT_DIR}/kodus_cli_key.env"
API_URL="${KODUS_API_URL:-http://localhost:3331}"

MAX_DIFF_BYTES=$((4500000))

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

USER_EMAIL="$(git config user.email || true)"
if [[ -z "$USER_EMAIL" ]]; then
  USER_EMAIL="local@kodus.ai"
fi

GIT_REMOTE="$(git remote get-url origin 2>/dev/null || true)"
BRANCH="$(git branch --show-current 2>/dev/null || true)"
COMMIT_SHA="$(git rev-parse HEAD 2>/dev/null || true)"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

batch_index=1
current_size=0
batch_file="${TMP_DIR}/batch_${batch_index}.diff"
touch "$batch_file"

flush_batch() {
  if [[ ! -s "$batch_file" ]]; then
    return
  fi

  PAYLOAD="$(KODUS_DIFF="$(cat "$batch_file")" \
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
    "cliVersion": "local-full",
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

  echo "Submitting batch ${batch_index}..."
  echo "$PAYLOAD" | \
    curl -sS -X POST "${API_URL}/cli/review" \
      -H "X-Team-Key: ${CLI_KEY}" \
      -H "Content-Type: application/json" \
      --data-binary @- \
    | python3 -m json.tool
  echo ""
}

while IFS= read -r -d '' file; do
  diff_part="$(git diff --no-index --no-color /dev/null -- "$file" || true)"
  if [[ -z "$diff_part" ]]; then
    continue
  fi

  part_size=${#diff_part}
  if (( current_size + part_size > MAX_DIFF_BYTES )); then
    flush_batch
    batch_index=$((batch_index + 1))
    batch_file="${TMP_DIR}/batch_${batch_index}.diff"
    : > "$batch_file"
    current_size=0
  fi

  printf "%s\n" "$diff_part" >> "$batch_file"
  current_size=$((current_size + part_size + 1))
done < <(git ls-files -z)

flush_batch
echo "Full review complete."
