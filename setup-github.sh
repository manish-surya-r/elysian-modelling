#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# Elysian [modelling] — GitHub setup + GitHub Pages deploy script
# Run from inside the project folder:
#   bash "/Users/shambala/Claude/Projects/ZEAL Neural/setup-github.sh"
# ─────────────────────────────────────────────────────────────────────────────

set -e  # exit on any error

PROJECT_DIR="/Users/shambala/Claude/Projects/ZEAL Neural"
REPO_NAME="elysian-modelling"
GITHUB_USER="manish-surya-r"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Elysian [modelling] — GitHub Deploy"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

cd "$PROJECT_DIR"

# ── Step 1: Git init ──────────────────────────────────────────────────────────
if [ ! -d ".git" ]; then
  echo "▶ Initialising git repository..."
  git init
  git config user.email "mxr809@case.edu"
  git config user.name "Manish"
else
  echo "✓ Git already initialised"
fi

# ── Step 2: Install dependencies (including gh-pages) ─────────────────────────
echo ""
echo "▶ Installing npm dependencies..."
npm install

# ── Step 3: Create .gitignore additions ───────────────────────────────────────
echo ""
echo "▶ Checking .gitignore..."
if ! grep -q "dist_deploy" .gitignore 2>/dev/null; then
  echo "dist_deploy/" >> .gitignore
  echo "dist2/" >> .gitignore
fi

# ── Step 4: Stage and commit ──────────────────────────────────────────────────
echo ""
echo "▶ Staging all files..."
git add -A

# Check if there's anything to commit
if git diff --cached --quiet; then
  echo "✓ Nothing new to commit"
else
  echo "▶ Committing..."
  git commit -m "feat: initial Elysian [modelling] — visual PyTorch architecture designer"
fi

# ── Step 5: Create GitHub repo & push ────────────────────────────────────────
echo ""
echo "▶ Checking GitHub CLI..."

if command -v gh &> /dev/null; then
  # gh CLI available — use it
  echo "✓ gh CLI found"
  echo "▶ Creating GitHub repo '$REPO_NAME'..."
  gh repo create "$REPO_NAME" --public --source=. --remote=origin --push || {
    # Repo might already exist — just push
    echo "  (repo may already exist, pushing to existing remote)"
    git remote remove origin 2>/dev/null || true
    git remote add origin "https://github.com/$GITHUB_USER/$REPO_NAME.git"
    git branch -M main
    git push -u origin main
  }
else
  # No gh CLI — set remote and push via HTTPS
  echo "  gh CLI not found — using git HTTPS"
  git remote remove origin 2>/dev/null || true
  git remote add origin "https://github.com/$GITHUB_USER/$REPO_NAME.git"
  git branch -M main
  echo ""
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "  ACTION REQUIRED:"
  echo "  1. Go to https://github.com/new"
  echo "  2. Create a repo named exactly:  $REPO_NAME"
  echo "  3. Set it to PUBLIC"
  echo "  4. Do NOT add README / .gitignore / license"
  echo "  5. Come back here and press ENTER"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  read -p "  Press ENTER after creating the repo on GitHub... "
  echo ""
  echo "▶ Pushing to GitHub..."
  git push -u origin main
fi

# ── Step 6: Deploy to GitHub Pages ────────────────────────────────────────────
echo ""
echo "▶ Building and deploying to GitHub Pages..."
npm run deploy

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  DONE!"
echo ""
echo "  Your app will be live at:"
echo "  https://$GITHUB_USER.github.io/$REPO_NAME/"
echo ""
echo "  GitHub Pages takes ~60 seconds to go live."
echo "  If it shows a 404, wait 1 min and refresh."
echo ""
echo "  ACTION REQUIRED (one-time):"
echo "  1. Go to https://github.com/$GITHUB_USER/$REPO_NAME/settings/pages"
echo "  2. Under 'Branch' → select 'gh-pages' → '/ (root)' → Save"
echo "  (If it already shows gh-pages selected, you're done!)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
