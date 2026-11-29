#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILDS_DIR="$MOBILE_DIR/builds"
EXPORT_PLIST="$MOBILE_DIR/credentials/ios/ExportOptions.plist"

MODE="archive"
CLEAN_FLAG=""
OPEN_AFTER=0

for arg in "$@"; do
  case "$arg" in
    --simulator) MODE="simulator" ;;
    --clean) CLEAN_FLAG="--clean" ;;
    --open) OPEN_AFTER=1 ;;
    *) echo "Unknown flag: $arg"; exit 1 ;;
  esac
done

if ! command -v xcodebuild >/dev/null 2>&1; then
  echo "✗ Xcode is not installed."
  exit 1
fi
if ! command -v pod >/dev/null 2>&1; then
  echo "✗ CocoaPods ('pod') is required for local iOS builds."
  echo "  Install once via Homebrew: brew install cocoapods"
  exit 1
fi

export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-https://tinkeryard.dev}"

cd "$MOBILE_DIR"

VERSION="$(node -e 'console.log(require("./app.json").expo.version)')"
BUILD_NUM="$(node -e 'console.log(require("./app.json").expo.ios.buildNumber || 1)')"

echo "→ Running expo prebuild for iOS (v$VERSION build $BUILD_NUM)..."
npx expo prebuild --platform ios --no-install $CLEAN_FLAG

echo "→ Installing CocoaPods..."
(cd "$MOBILE_DIR/ios" && pod install)

WORKSPACE="$(find "$MOBILE_DIR/ios" -maxdepth 1 -name '*.xcworkspace' | head -n 1)"
if [ -z "$WORKSPACE" ]; then
  echo "✗ No .xcworkspace generated inside mobile/ios"
  exit 1
fi
SCHEME="$(basename "$WORKSPACE" .xcworkspace)"

mkdir -p "$BUILDS_DIR"

if [ "$MODE" = "simulator" ]; then
  DERIVED="$BUILDS_DIR/ios-sim-derived"
  echo "→ Building Release iOS Simulator app ($SCHEME)..."
  xcodebuild \
    -workspace "$WORKSPACE" \
    -scheme "$SCHEME" \
    -configuration Release \
    -sdk iphonesimulator \
    -derivedDataPath "$DERIVED" \
    build
  APP_SRC="$DERIVED/Build/Products/Release-iphonesimulator/$SCHEME.app"
  APP_OUT="$BUILDS_DIR/TallyBack-v${VERSION}-b${BUILD_NUM}-sim.app"
  rm -rf "$APP_OUT"
  cp -R "$APP_SRC" "$APP_OUT"
  echo "✓ iOS Simulator build ready: $APP_OUT"
  exit 0
fi

ARCHIVE_PATH="$BUILDS_DIR/TallyBack-v${VERSION}-b${BUILD_NUM}.xcarchive"
rm -rf "$ARCHIVE_PATH"

echo "→ Archiving App Store release ($SCHEME)..."
xcodebuild \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -sdk iphoneos \
  -archivePath "$ARCHIVE_PATH" \
  -allowProvisioningUpdates \
  archive

echo "✓ iOS Archive ready: $ARCHIVE_PATH"

if [ -f "$EXPORT_PLIST" ] && ! grep -q "YOUR_APPLE_TEAM_ID" "$EXPORT_PLIST"; then
  EXPORT_DIR="$BUILDS_DIR/TallyBack-v${VERSION}-b${BUILD_NUM}-ipa"
  rm -rf "$EXPORT_DIR"
  echo "→ Exporting App Store .ipa using ExportOptions.plist..."
  xcodebuild \
    -exportArchive \
    -archivePath "$ARCHIVE_PATH" \
    -exportPath "$EXPORT_DIR" \
    -exportOptionsPlist "$EXPORT_PLIST" \
    -allowProvisioningUpdates
  IPA_FOUND="$(find "$EXPORT_DIR" -maxdepth 1 -name '*.ipa' | head -n 1)"
  if [ -n "$IPA_FOUND" ]; then
    IPA_FINAL="$BUILDS_DIR/TallyBack-v${VERSION}-b${BUILD_NUM}.ipa"
    mv "$IPA_FOUND" "$IPA_FINAL"
    echo "✓ App Store .ipa ready: $IPA_FINAL ($(du -h "$IPA_FINAL" | awk '{print $1}'))"
    echo "  Upload to TestFlight / App Store using Apple's Transporter app or: xcrun altool / Xcode Organizer."
  fi
else
  echo "! Skipping automatic .ipa export (Team ID not yet set in $EXPORT_PLIST)."
  echo "  Opening or distributing via Xcode Organizer: open \"$ARCHIVE_PATH\""
  if [ "$OPEN_AFTER" -eq 1 ]; then
    open "$ARCHIVE_PATH"
  fi
fi
