#!/usr/bin/env bash
# ==============================================================================
# push.sh — Commit local changes and push to GitHub
#
# One-time setup (do this once before first push):
#   1. Create a new GitHub repository (empty, no README) via github.com/new
#      or: gh repo create <YOUR_GITHUB_USER>/ia-planner --public --source=. --remote=origin
#   2. Edit REPO_URL below with YOUR actual repo URL.
#   3. chmod +x push.sh
#   4. ./push.sh "initial commit"
#
# Day-to-day:
#   ./push.sh "fix: tighten bottleneck threshold"
# ==============================================================================

set -euo pipefail

# --- CONFIG: replace these placeholders before first push ---------------------
REPO_URL="<YOUR_GITHUB_REPO_URL>"     # e.g. git@github.com:yourname/ia-planner.git
DEFAULT_BRANCH="main"
# ------------------------------------------------------------------------------

cd "$(dirname "$0")"

# Commit message from first arg or default
COMMIT_MSG="${1:-chore: update site}"

# Initialize repo on first run
if [ ! -d .git ]; then
  echo "→ Initializing git repository…"
  git init -q
  git branch -M "$DEFAULT_BRANCH"
fi

# Ensure origin remote is set and correct
if [ "$REPO_URL" = "<YOUR_GITHUB_REPO_URL>" ]; then
  echo "ERROR: Open push.sh and set REPO_URL to your GitHub repo URL first." >&2
  exit 1
fi

if git remote get-url origin >/dev/null 2>&1; then
  CURRENT_URL="$(git remote get-url origin)"
  if [ "$CURRENT_URL" != "$REPO_URL" ]; then
    echo "→ Updating origin remote…"
    git remote set-url origin "$REPO_URL"
  fi
else
  echo "→ Adding origin remote…"
  git remote add origin "$REPO_URL"
fi

# Stage + commit if there are changes
if [ -n "$(git status --porcelain)" ]; then
  echo "→ Staging changes…"
  git add -A
  echo "→ Committing: \"$COMMIT_MSG\""
  git commit -m "$COMMIT_MSG"
else
  echo "→ No changes to commit."
fi

# Push
echo "→ Pushing to $REPO_URL ($DEFAULT_BRANCH)…"
git push -u origin "$DEFAULT_BRANCH"

echo "✓ Pushed to GitHub."
