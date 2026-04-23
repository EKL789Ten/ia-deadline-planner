#!/usr/bin/env bash
# ==============================================================================
# deploy.sh — Deploy the static site to Cloudflare Pages via Wrangler
#
# One-time setup (do this once before first deploy):
#   1. Install Node.js 18+ if you don't already have it.
#   2. Install Wrangler globally (or let npx fetch it):   npm i -g wrangler
#   3. Authenticate with Cloudflare:                      wrangler login
#      (opens browser to approve access to your Cloudflare account)
#   4. Edit PROJECT_NAME below if you want something other than "ia-planner"
#      (must be lowercase alphanumeric with dashes, max 58 chars).
#   5. chmod +x deploy.sh
#   6. ./deploy.sh
#
# The first deploy creates the Cloudflare Pages project automatically if it
# doesn't already exist. Subsequent runs update it.
#
# Preview vs Production:
#   ./deploy.sh              → production (main URL: <project>.pages.dev)
#   ./deploy.sh preview      → preview deployment (unique URL per run)
# ==============================================================================

set -euo pipefail

# --- CONFIG -------------------------------------------------------------------
PROJECT_NAME="ia-planner"                 # TODO: change to your preferred slug
OUTPUT_DIR="."                            # static site root
BRANCH_PROD="main"
# ------------------------------------------------------------------------------

cd "$(dirname "$0")"

MODE="${1:-production}"

# Pick branch label based on mode (affects Cloudflare Pages environment)
if [ "$MODE" = "preview" ]; then
  BRANCH="preview-$(date +%Y%m%d-%H%M%S)"
  echo "→ Deploying as PREVIEW (branch: $BRANCH)"
else
  BRANCH="$BRANCH_PROD"
  echo "→ Deploying to PRODUCTION (branch: $BRANCH)"
fi

# Confirm wrangler is available
if ! command -v wrangler >/dev/null 2>&1 && ! command -v npx >/dev/null 2>&1; then
  echo "ERROR: Neither 'wrangler' nor 'npx' found. Install Node.js 18+ first." >&2
  exit 1
fi

WRANGLER="wrangler"
if ! command -v wrangler >/dev/null 2>&1; then
  WRANGLER="npx --yes wrangler@latest"
fi

# Confirm auth
if ! $WRANGLER whoami >/dev/null 2>&1; then
  echo "→ Not logged in. Opening Cloudflare login…"
  $WRANGLER login
fi

echo "→ Uploading $OUTPUT_DIR to Cloudflare Pages project \"$PROJECT_NAME\"…"

# wrangler pages deploy <dir> --project-name <name> --branch <branch>
# --commit-dirty=true silences the clean-tree warning when running locally.
$WRANGLER pages deploy "$OUTPUT_DIR" \
  --project-name "$PROJECT_NAME" \
  --branch "$BRANCH" \
  --commit-dirty=true

echo ""
echo "✓ Deploy complete."
echo "   Production URL: https://$PROJECT_NAME.pages.dev"
echo "   Dashboard:      https://dash.cloudflare.com/?to=/:account/pages/view/$PROJECT_NAME"
