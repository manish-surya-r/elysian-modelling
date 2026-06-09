#!/usr/bin/env bash
cd "/Users/shambala/Claude/Projects/ZEAL Neural"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Elysian [modelling] — Fix remote + Deploy to GitHub Pages"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

echo "▶ Fixing git remote URL..."
git remote set-url origin https://github.com/manish-surya-r/elysian-modelling.git
echo "✓ Remote is now: $(git remote get-url origin)"

echo ""
echo "▶ Running npm deploy (build + gh-pages push)..."
npm run deploy

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  Deploy complete!"
echo "  Live URL: https://manish-surya-r.github.io/elysian-modelling/"
echo "  (GitHub Pages takes ~60s to go live)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
read -p "  Press ENTER to close..."
