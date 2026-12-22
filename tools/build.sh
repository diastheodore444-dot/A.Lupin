#!/bin/sh
# Builds the website into docs/ and keeps the online settings in docs/firebase-config.js. Run "npm install" once before. Usage: tools/build.sh
set -e; cd "$(dirname "$0")/.."
if grep -q 'apiKey: *"[^"]' docs/firebase-config.js 2>/dev/null; then cp docs/firebase-config.js public/firebase-config.js; fi
npx tsc --noEmit; npx vite build --outDir docs --emptyOutDir; touch docs/.nojekyll
