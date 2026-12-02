#!/usr/bin/env bash
set -euo pipefail

WORKSPACE="/home/lucas/Área de trabalho/projetos/rao3-capacitor"

cd "$WORKSPACE"

echo "==> npm run build"
npm run build 2>&1 | tail -n 5
echo "npm run build exit=$?"

echo "==> npx cap sync"
npx cap sync 2>&1 | tail -n 8
echo "npx cap sync exit=$?"

echo "==> cd android && ./gradlew assembleDebug"
cd android && ./gradlew assembleDebug 2>&1 | tail -n 8
echo "gradlew exit=$?"
