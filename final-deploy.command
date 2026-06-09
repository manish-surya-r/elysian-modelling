#!/usr/bin/env bash
cd "/Users/shambala/Claude/Projects/ZEAL Neural"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Elysian [modelling] — Final Deploy to GitHub Pages"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Restore to the URL GitHub Desktop actually used (manish-surya-r)
echo "▶ Setting correct remote URL..."
git remote set-url origin https://github.com/manish-surya-r/elysian-modelling.git
echo "✓ Remote: $(git remote get-url origin)"

# Clear the gh-pages cache so it re-clones fresh
echo "▶ Clearing gh-pages cache..."
rm -rf node_modules/.cache/gh-pages

echo ""
echo "▶ Building and deploying..."
npm run deploy

EXIT_CODE=$?
echo ""
if [ $EXIT_CODE -eq 0 ]; then
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "  ✅  Deploy complete!"
  echo "  Live in ~60s: https://manish-surya-r.github.io/elysian-modelling/"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
else
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
  echo "  ❌  Deploy failed (exit $EXIT_CODE) — see output above"
  echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
fi
read -p "  Press ENTER to close..."
