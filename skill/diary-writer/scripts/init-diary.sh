#!/usr/bin/env bash
# Creates (or reuses) the orphan "diary" branch of the current repo and a worktree next to the repo.
# Usage: bash init-diary.sh [branch-name]
# Prints as its last line: WORKTREE=<path>
set -euo pipefail

BRANCH="${1:-diary}"
ROOT="$(git rev-parse --show-toplevel)"
NAME="$(basename "$ROOT")"
WT="$(dirname "$ROOT")/${NAME}-diary"

# The worktree already exists: reuse it.
if [ -d "$WT/.git" ] || [ -f "$WT/.git" ]; then
  echo "Worktree already present."
  echo "WORKTREE=$WT"
  exit 0
fi

if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
  git worktree add "$WT" "$BRANCH" >/dev/null
elif git remote get-url origin >/dev/null 2>&1 && git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
  git fetch origin "$BRANCH:$BRANCH" >/dev/null 2>&1
  git worktree add "$WT" "$BRANCH" >/dev/null
else
  # New branch with no history in common with the rest.
  git worktree add --detach "$WT" >/dev/null
  (
    cd "$WT"
    git checkout --orphan "$BRANCH" >/dev/null 2>&1
    git rm -rf --quiet . >/dev/null 2>&1 || true
    git clean -fdxq
    mkdir -p diary/entries diary/assets
    touch diary/assets/.gitkeep
    cat > diary/.state.json <<'JSON'
{
  "version": 1,
  "lastCommit": null,
  "generatedAt": null,
  "entries": {}
}
JSON
    git add -A
    git commit -q -m "diary: initialization"
  )
fi

echo "Branch '$BRANCH' ready."
echo "WORKTREE=$WT"
