#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILDS_DIR="$MOBILE_DIR/builds"
EXPORT_PLIST="$MOBILE_DIR/credentials/ios/ExportOptions.plist"

MODE="archive"
CLEAN_FLAG=""
OPEN_AFTER=0
UPLOAD_AFTER=0

for arg in "$@"; do
  case "$arg" in
    --simulator) MODE="simulator" ;;
    --clean) CLEAN_FLAG="--clean" ;;
    --open) OPEN_AFTER=1 ;;
    --upload) UPLOAD_AFTER=1 ;;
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

export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-https://www.tinkeryard.dev}"

cd "$MOBILE_DIR"

echo "→ Running TypeScript pre-flight check..."
npm run typecheck

VERSION="$(node -e 'console.log(require("./app.json").expo.version)')"
BUILD_NUM="$(node -e 'console.log(require("./app.json").expo.ios.buildNumber || 1)')"

echo "→ Running expo prebuild for iOS (v$VERSION build $BUILD_NUM · API=$EXPO_PUBLIC_API_URL)..."
CI=1 npx expo prebuild --platform ios --no-install $CLEAN_FLAG

echo "→ Installing CocoaPods..."
(cd "$MOBILE_DIR/ios" && pod install)

FMT_BASE="$MOBILE_DIR/ios/Pods/fmt/include/fmt/base.h"
if [ -f "$FMT_BASE" ] && grep -q "__apple_build_version__) && __apple_build_version__ < 14000029L" "$FMT_BASE"; then
  chmod u+w "$FMT_BASE"
  node -e '
    const fs = require("fs");
    const p = process.argv[1];
    const src = fs.readFileSync(p, "utf8");
    const out = src.replace(
      "#elif defined(__apple_build_version__) && __apple_build_version__ < 14000029L",
      "#elif defined(__apple_build_version__)"
    );
    fs.writeFileSync(p, out, "utf8");
  ' "$FMT_BASE"
  echo "✓ Patched Pods/fmt/include/fmt/base.h for Xcode 26 Apple Clang consteval compatibility"
fi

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

TEAM_ID="${APPLE_TEAM_ID:-}"
if [ -z "$TEAM_ID" ] && [ -f "$EXPORT_PLIST" ]; then
  TEAM_ID="$(/usr/libexec/PlistBuddy -c "Print :teamID" "$EXPORT_PLIST" 2>/dev/null || true)"
fi
if [ -z "$TEAM_ID" ] || [ "$TEAM_ID" = "YOUR_APPLE_TEAM_ID" ]; then
  echo "✗ Apple Development Team ID is required to archive for App Store / TestFlight."
  echo "  1. Run: npm run release:setup-signing"
  echo "  2. Set <key>teamID</key> in $EXPORT_PLIST (or pass APPLE_TEAM_ID=...)."
  exit 1
fi

ARCHIVE_PATH="$BUILDS_DIR/TallyBack-v${VERSION}-b${BUILD_NUM}.xcarchive"
rm -rf "$ARCHIVE_PATH"

echo "→ Archiving App Store release ($SCHEME · Team $TEAM_ID)..."
xcodebuild \
  -workspace "$WORKSPACE" \
  -scheme "$SCHEME" \
  -configuration Release \
  -sdk iphoneos \
  -archivePath "$ARCHIVE_PATH" \
  DEVELOPMENT_TEAM="$TEAM_ID" \
  CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates \
  archive

echo "✓ iOS Archive ready: $ARCHIVE_PATH"

IPA_FINAL=""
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
  fi
fi

if [ "$UPLOAD_AFTER" -eq 1 ]; then
  if [ -z "$IPA_FINAL" ] || [ ! -f "$IPA_FINAL" ]; then
    echo "✗ Cannot upload: no exported .ipa found. Ensure $EXPORT_PLIST has your Team ID."
    exit 1
  fi
  if [ -z "${ASC_KEY_ID:-}" ] || [ -z "${ASC_ISSUER_ID:-}" ]; then
    echo "✗ --upload requires ASC_KEY_ID and ASC_ISSUER_ID env vars (with AuthKey_<ASC_KEY_ID>.p8 in ~/.appstoreconnect/private_keys/)."
    exit 1
  fi
  echo "→ Uploading $IPA_FINAL to App Store Connect / TestFlight..."
  xcrun altool --upload-app --type ios -f "$IPA_FINAL" --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID"
  echo "✓ TestFlight upload finished."
elif [ -n "$IPA_FINAL" ]; then
  echo "  Upload to TestFlight / App Store using Apple Transporter, Xcode Organizer, or re-run with --upload (ASC_KEY_ID/ASC_ISSUER_ID)."
fi

if [ "$OPEN_AFTER" -eq 1 ]; then
  open "$ARCHIVE_PATH"
fi
