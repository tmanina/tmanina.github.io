#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?Set ANDROID_HOME}"
tools="$ANDROID_HOME/build-tools/35.0.0"
keys="$HOME/.config/tmanina-android-test"
test -f "$keys/test.p12" && test -f "$keys/password" || { echo 'TEST signing key missing'; exit 1; }
(cd .. && CF_PAGES_BRANCH=testing NEXT_PUBLIC_DAHL_API_KEY='' NEXT_PUBLIC_GROQ_API_KEY='' npm run build)
node prepare.mjs
node_modules/.bin/cap sync android
(cd android && ./gradlew :app:assembleRelease --max-workers=3)
apk="$PWD/Tmanina-TEST.apk"
"$tools/apksigner" sign --ks "$keys/test.p12" --ks-key-alias tmanina-test --ks-pass "file:$keys/password" --out "$apk" android/app/build/outputs/apk/release/app-release-unsigned.apk
"$tools/apksigner" verify --verbose "$apk"
du -h "$apk"
