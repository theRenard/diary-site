#!/usr/bin/env bash
# Crea (o riusa) il ramo orfano "diary" del repo corrente e un worktree accanto al repo.
# Uso: bash init-diary.sh [nome-ramo]
# Stampa come ultima riga: WORKTREE=<percorso>
set -euo pipefail

BRANCH="${1:-diary}"
ROOT="$(git rev-parse --show-toplevel)"
NAME="$(basename "$ROOT")"
WT="$(dirname "$ROOT")/${NAME}-diary"

# Il worktree esiste già: lo riusiamo.
if [ -d "$WT/.git" ] || [ -f "$WT/.git" ]; then
  echo "Worktree già presente."
  echo "WORKTREE=$WT"
  exit 0
fi

if git show-ref --verify --quiet "refs/heads/$BRANCH"; then
  git worktree add "$WT" "$BRANCH" >/dev/null
elif git remote get-url origin >/dev/null 2>&1 && git ls-remote --exit-code --heads origin "$BRANCH" >/dev/null 2>&1; then
  git fetch origin "$BRANCH:$BRANCH" >/dev/null 2>&1
  git worktree add "$WT" "$BRANCH" >/dev/null
else
  # Ramo nuovo senza storia in comune con il resto.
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
    git commit -q -m "diary: inizializzazione"
  )
fi

echo "Ramo '$BRANCH' pronto."
echo "WORKTREE=$WT"
