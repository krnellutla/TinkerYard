#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILDS_DIR="$MOBILE_DIR/builds"
PROPS_FILE="$MOBILE_DIR/credentials/android/keystore.properties"

MODE="aab"
CLEAN_FLAG=""
for arg in "$@"; do
  case "$arg" in
    --apk) MODE="apk" ;;
    --clean) CLEAN_FLAG="--clean" ;;
    *) echo "Unknown flag: $arg"; exit 1 ;;
  esac
done

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-https://tinkeryard.dev}"

# Resolve compatible JDK 17 or 21 for React Native Gradle
resolve_jdk() {
  for candidate in \
    "${JAVA_HOME:-}" \
    "/usr/local/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" \
    "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" \
    "/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home" \
    "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home" \
    "$(/usr/libexec/java_home -v 17 2>/dev/null || true)" \
    "$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
  do
    if [ -n "$candidate" ] && [ -x "$candidate/bin/java" ]; then
      echo "$candidate"
      return 0
    fi
  done
  return 1
}

if JAVA_HOME_RESOLVED="$(resolve_jdk)"; then
  export JAVA_HOME="$JAVA_HOME_RESOLVED"
  export PATH="$JAVA_HOME/bin:$PATH"
  echo "Using JAVA_HOME=$JAVA_HOME"
else
  echo "✗ JDK 17 or 21 is required to compile Android Gradle builds locally."
  echo "  Install once via Homebrew: brew install openjdk@17"
  exit 1
fi

cd "$MOBILE_DIR"

VERSION="$(node -e 'console.log(require("./app.json").expo.version)')"
VERSION_CODE="$(node -e 'console.log(require("./app.json").expo.android.versionCode || 1)')"

echo "→ Running expo prebuild for Android (v$VERSION code $VERSION_CODE)..."
npx expo prebuild --platform android --no-install $CLEAN_FLAG

# Wire release signing cleanly into generated android/app/build.gradle when keystore exists
GRADLE_ARGS=()
if [ -f "$PROPS_FILE" ]; then
  STORE_REL="$(grep '^storeFile=' "$PROPS_FILE" | cut -d= -f2-)"
  STORE_PASS="$(grep '^storePassword=' "$PROPS_FILE" | cut -d= -f2-)"
  KEY_ALIAS="$(grep '^keyAlias=' "$PROPS_FILE" | cut -d= -f2-)"
  KEY_PASS="$(grep '^keyPassword=' "$PROPS_FILE" | cut -d= -f2-)"
  STORE_ABS="$MOBILE_DIR/credentials/android/$STORE_REL"

  node -e '
    const fs = require("fs");
    const p = "android/app/build.gradle";
    let g = fs.readFileSync(p, "utf8");
    if (!g.includes("TALLYBACK_UPLOAD_STORE_FILE")) {
      g = g.replace(
        /signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?\}\s*\}/,
        (m) => m.replace(/\}\s*$/, `    release {\n            if (project.hasProperty("TALLYBACK_UPLOAD_STORE_FILE")) {\n                storeFile file(TALLYBACK_UPLOAD_STORE_FILE)\n                storePassword TALLYBACK_UPLOAD_STORE_PASSWORD\n                keyAlias TALLYBACK_UPLOAD_KEY_ALIAS\n                keyPassword TALLYBACK_UPLOAD_KEY_PASSWORD\n            }\n        }\n    }`)
      );
      g = g.replace(
        /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
        "$1signingConfig project.hasProperty(\"TALLYBACK_UPLOAD_STORE_FILE\") ? signingConfigs.release : signingConfigs.debug"
      );
      fs.writeFileSync(p, g, "utf8");
    }
  '
  GRADLE_ARGS+=(
    "-PTALLYBACK_UPLOAD_STORE_FILE=$STORE_ABS"
    "-PTALLYBACK_UPLOAD_STORE_PASSWORD=$STORE_PASS"
    "-PTALLYBACK_UPLOAD_KEY_ALIAS=$KEY_ALIAS"
    "-PTALLYBACK_UPLOAD_KEY_PASSWORD=$KEY_PASS"
  )
  echo "✓ Release keystore wired: $STORE_ABS"
else
  echo "! No release keystore found at $PROPS_FILE (building debug-signed release; run 'npm run release:setup-signing' for Play Store signing)"
fi

mkdir -p "$BUILDS_DIR"
cd "$MOBILE_DIR/android"

if [ "$MODE" = "apk" ]; then
  echo "→ Building Android release APK..."
  ./gradlew assembleRelease "${GRADLE_ARGS[@]}"
  SRC="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"
  OUT="$BUILDS_DIR/TallyBack-v${VERSION}-c${VERSION_CODE}.apk"
else
  echo "→ Building Google Play Store AAB..."
  ./gradlew bundleRelease "${GRADLE_ARGS[@]}"
  SRC="$MOBILE_DIR/android/app/build/outputs/bundle/release/app-release.aab"
  OUT="$BUILDS_DIR/TallyBack-v${VERSION}-c${VERSION_CODE}.aab"
fi

cp "$SRC" "$OUT"
echo ""
echo "✓ Android build ready: $OUT ($(du -h "$OUT" | awk '{print $1}'))"
