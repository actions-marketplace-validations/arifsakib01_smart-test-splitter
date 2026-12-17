#!/usr/bin/env bash
# smart-test-splitter deploy script
# Run: chmod +x deploy.sh && ./deploy.sh

set -euo pipefail

# ========== CONFIG - EDIT THESE ==========
GITHUB_USERNAME=""      # Your GitHub username (required)
REPO_NAME="smart-test-splitter"
NPM_REGISTRY="npm"      # "npm" or "github" (GitHub Packages)
VERSION_TYPE="patch"    # patch, minor, major
# ==========================================

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log() { echo -e "${BLUE}[deploy]${NC} $*"; }
success() { echo -e "${GREEN}[✓]${NC} $*"; }
warn() { echo -e "${YELLOW}[!]${NC} $*"; }
error() { echo -e "${RED}[✗]${NC} $*"; exit 1; }

# --- Pre-flight checks ---
command -v git >/dev/null || error "git not installed"
command -v npm >/dev/null || error "npm not installed"
command -v gh >/dev/null || error "GitHub CLI (gh) not installed. Install: https://cli.github.com/"
command -v ncc >/dev/null || error "@vercel/ncc not installed globally. Run: npm i -g @vercel/ncc"

[[ -n "$GITHUB_USERNAME" ]] || error "Edit deploy.sh and set GITHUB_USERNAME"

log "Checking GitHub auth..."
gh auth status >/dev/null 2>&1 || error "Run: gh auth login"

# --- Build ---
log "Installing dependencies..."
npm ci --prefer-offline --no-audit --no-fund 2>/dev/null || npm install --prefer-offline --no-audit --no-fund

log "Running tests..."
npm test -- --passWithNoTests 2>/dev/null || npm test

log "Building action + CLI..."
npm run build
npm run build:cli

# Verify builds exist
[[ -f dist/index.js ]] || error "dist/index.js missing - build failed"
[[ -f dist/cli/index.js ]] || error "dist/cli/index.js missing - build failed"
success "Build complete"

# --- Git setup ---
if [[ ! -d .git ]]; then
  log "Initializing git repo..."
  git init
  git add .
  git commit -m "chore: initial commit"
fi

# --- Create GitHub repo ---
log "Creating GitHub repo: $GITHUB_USERNAME/$REPO_NAME"
if gh repo view "$GITHUB_USERNAME/$REPO_NAME" >/dev/null 2>&1; then
  warn "Repo exists, pushing..."
else
  gh repo create "$GITHUB_USERNAME/$REPO_NAME" --public --source=. --push
  success "Repo created and pushed"
fi

# --- Enable Actions ---
log "Enabling GitHub Actions..."
gh api -X PUT "repos/$GITHUB_USERNAME/$REPO_NAME/actions/permissions" \
  -f enabled=true \
  -f allowed_actions=all >/dev/null
success "Actions enabled"

# --- Configure secrets for npm publish ---
if [[ "$NPM_REGISTRY" == "npm" ]]; then
  log "Configure NPM_TOKEN secret for npm publishing..."
  echo "Go to: https://github.com/$GITHUB_USERNAME/$REPO_NAME/settings/secrets/actions"
  echo "Add secret: NPM_TOKEN (from https://www.npmjs.com/settings/tokens)"
  read -p "Press Enter when done..."
elif [[ "$NPM_REGISTRY" == "github" ]]; then
  log "Using GITHUB_TOKEN (auto-available) for GitHub Packages"
fi

# --- Release ---
log "Creating release v$(cat package.json | grep '"version"' | head -1 | sed 's/.*"version": "\(.*\)".*/\1/')..."
CURRENT_VERSION=$(cat package.json | grep '"version"' | head -1 | sed 's/.*"version": "\(.*\)".*/\1/')
NEW_VERSION=$(npm version $VERSION_TYPE --no-git-tag-version -q)
git add package.json package-lock.json 2>/dev/null || true
git commit -m "chore: release $NEW_VERSION"
git tag "$NEW_VERSION"
git push --follow-tags

success "Pushed tag $NEW_VERSION - release workflow triggered!"

# --- Verify ---
log "Checking release workflow..."
sleep 5
gh run list --repo "$GITHUB_USERNAME/$REPO_NAME" --workflow=release.yml --limit=1 --json conclusion,status,url -q '.[0] | "\(.status) \(.conclusion) \(.url)"'

echo ""
success "🎉 Deployment initiated!"
echo ""
echo "Next steps:"
echo "  1. Watch release: https://github.com/$GITHUB_USERNAME/$REPO_NAME/actions"
echo "  2. Marketplace listing: https://github.com/marketplace/actions/smart-test-splitter"
echo "  3. Test install: Add to a repo's workflow:"
echo ""
echo "    - uses: $GITHUB_USERNAME/$REPO_NAME@v1"
echo "      with:"
echo "        test-glob: \"**/*.test.ts\""
echo "        runner-count: 4"
echo ""
echo "  4. Share launch: https://github.com/$GITHUB_USERNAME/$REPO_NAME"