#!/bin/bash
# build.sh: simulator build of the demo app from this worktree. No signing, no EAS, no account.
set -e
H=$(cd "$(dirname "$0")" && pwd); A="$H/../../TravelCostApp"; cd "$A"
pnpm install --frozen-lockfile
[ -f demo.js ] || "$H/apply.sh" "$PWD"
export CI=1 EXPO_NO_TELEMETRY=1
npx expo prebuild --platform ios --no-install
cd ios && pod install
xcodebuild -workspace BudgetDemo.xcworkspace -scheme BudgetDemo -configuration Release -sdk iphonesimulator -destination "generic/platform=iOS Simulator" -derivedDataPath build ONLY_ACTIVE_ARCH=YES ARCHS=arm64 CODE_SIGNING_ALLOWED=NO -quiet build
ls -d build/Build/Products/Release-iphonesimulator/*.app
