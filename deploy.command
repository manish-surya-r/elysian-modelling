#!/usr/bin/env bash
# Double-click this file to build and deploy Elysian [neural] to GitHub Pages
cd "/Users/shambala/Claude/Projects/ZEAL Neural"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Elysian [neural] — Installing deps & deploying to GitHub Pages"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

npm install && npm run deploy

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  ✅  Deploy complete!"
echo "  Live URL: https://manish-surya-r.github.io/elysian-neural/"
echo "  (GitHub Pages takes ~60s to go live)"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
read -p "  Press ENTER to close..."
