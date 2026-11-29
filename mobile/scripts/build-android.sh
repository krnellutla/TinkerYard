#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
BUILDS_DIR="$MOBILE_DIR/builds"
PROPS_FILE="$MOBILE_DIR/credentials/android/keystore.properties"

MODE="aab"
CLEAN_FLAG=""
DEBUG_SIGN=0

for arg in "$@"; do
  case "$arg" in
    --apk) MODE="apk" ;;
    --clean) CLEAN_FLAG="--clean" ;;
    --debug-sign) DEBUG_SIGN=1 ;;
    *) echo "Unknown flag: $arg"; exit 1 ;;
  esac
done

if [ "$DEBUG_SIGN" -eq 1 ] && [ "$MODE" != "apk" ]; then
  echo "✗ --debug-sign is only allowed alongside --apk for local developer installs (Play Store .aab must be upload-key signed)."
  exit 1
fi

export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
export EXPO_PUBLIC_API_URL="${EXPO_PUBLIC_API_URL:-https://www.tinkeryard.dev}"

is_jdk_17_or_21() {
  local java_home="$1"
  [ -n "$java_home" ] && [ -x "$java_home/bin/java" ] || return 1
  "$java_home/bin/java" -version 2>&1 | grep -Eq 'version "(17|21)\.'
}

# Resolve compatible JDK 17 or 21 for React Native Gradle
resolve_jdk() {
  for candidate in \
    "${JAVA_HOME:-}" \
    "$HOME/.local/jdks/temurin-17/Contents/Home" \
    "$HOME/.local/jdks/temurin-21/Contents/Home" \
    "/usr/local/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" \
    "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home" \
    "/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home" \
    "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home" \
    "$(/usr/libexec/java_home -v 17 2>/dev/null || true)" \
    "$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
  do
    if is_jdk_17_or_21 "$candidate"; then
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
  echo "✗ JDK 17 or 21 is required to compile Android Gradle builds locally (Android Studio JBR 25 is incompatible with RN Gradle 8.x)."
  echo "  Install once via Homebrew: brew install openjdk@17"
  exit 1
fi

if [ ! -f "$PROPS_FILE" ]; then
  if [ "$MODE" = "apk" ] && [ "$DEBUG_SIGN" -eq 1 ]; then
    echo "! Warning: No release keystore at $PROPS_FILE; continuing with --debug-sign for local APK only."
  else
    echo "✗ Release keystore missing at $PROPS_FILE."
    echo "  Run: npm run release:setup-signing (and back up mobile/credentials/)."
    echo "  For an unsigned/debug local test APK only, pass: --apk --debug-sign"
    exit 1
  fi
fi

cd "$MOBILE_DIR"

echo "→ Running TypeScript pre-flight check..."
npm run typecheck

VERSION="$(node -e 'console.log(require("./app.json").expo.version)')"
VERSION_CODE="$(node -e 'console.log(require("./app.json").expo.android.versionCode || 1)')"

echo "→ Running expo prebuild for Android (v$VERSION code $VERSION_CODE · API=$EXPO_PUBLIC_API_URL)..."
CI=1 npx expo prebuild --platform android --no-install $CLEAN_FLAG

# Wire release signing cleanly into generated android/app/build.gradle when keystore exists
if [ -f "$PROPS_FILE" ]; then
  STORE_REL="$(grep '^storeFile=' "$PROPS_FILE" | cut -d= -f2-)"
  STORE_PASS="$(grep '^storePassword=' "$PROPS_FILE" | cut -d= -f2-)"
  KEY_ALIAS="$(grep '^keyAlias=' "$PROPS_FILE" | cut -d= -f2-)"
  KEY_PASS="$(grep '^keyPassword=' "$PROPS_FILE" | cut -d= -f2-)"
  STORE_ABS="$MOBILE_DIR/credentials/android/$STORE_REL"

  if [ ! -f "$STORE_ABS" ]; then
    echo "✗ Keystore file referenced in $PROPS_FILE not found: $STORE_ABS"
    exit 1
  fi

  node -e '
    const fs = require("fs");
    const p = "android/app/build.gradle";
    let g = fs.readFileSync(p, "utf8");
    if (!g.includes("TALLYBACK_UPLOAD_STORE_FILE")) {
      const nextConfigs = g.replace(
        /signingConfigs\s*\{[\s\S]*?debug\s*\{[\s\S]*?\}\s*\}/,
        (m) => m.replace(/\}\s*$/, `    release {\n            if (project.hasProperty("TALLYBACK_UPLOAD_STORE_FILE")) {\n                storeFile file(TALLYBACK_UPLOAD_STORE_FILE)\n                storePassword TALLYBACK_UPLOAD_STORE_PASSWORD\n                keyAlias TALLYBACK_UPLOAD_KEY_ALIAS\n                keyPassword TALLYBACK_UPLOAD_KEY_PASSWORD\n            }\n        }\n    }`)
      );
      if (nextConfigs === g) {
        throw new Error("Could not patch signingConfigs block in android/app/build.gradle");
      }
      g = nextConfigs.replace(
        /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
        "$1signingConfig project.hasProperty(\"TALLYBACK_UPLOAD_STORE_FILE\") ? signingConfigs.release : signingConfigs.debug"
      );
      if (g === nextConfigs) {
        throw new Error("Could not patch release signingConfig in android/app/build.gradle");
      }
      fs.writeFileSync(p, g, "utf8");
    }
    const finalGradle = fs.readFileSync(p, "utf8");
    if (!finalGradle.includes("TALLYBACK_UPLOAD_STORE_FILE") || !finalGradle.includes("signingConfigs.release")) {
      throw new Error("Release signing verification failed in android/app/build.gradle");
    }
  '

  export ORG_GRADLE_PROJECT_TALLYBACK_UPLOAD_STORE_FILE="$STORE_ABS"
  export ORG_GRADLE_PROJECT_TALLYBACK_UPLOAD_STORE_PASSWORD="$STORE_PASS"
  export ORG_GRADLE_PROJECT_TALLYBACK_UPLOAD_KEY_ALIAS="$KEY_ALIAS"
  export ORG_GRADLE_PROJECT_TALLYBACK_UPLOAD_KEY_PASSWORD="$KEY_PASS"
  echo "✓ Release keystore wired via Gradle env vars: $STORE_ABS"
fi

mkdir -p "$BUILDS_DIR"
cd "$MOBILE_DIR/android"

if [ "$MODE" = "apk" ]; then
  echo "→ Building Android release APK..."
  ./gradlew assembleRelease
  SRC="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"
  OUT="$BUILDS_DIR/TallyBack-v${VERSION}-c${VERSION_CODE}.apk"
else
  echo "→ Building Google Play Store AAB..."
  ./gradlew bundleRelease
  SRC="$MOBILE_DIR/android/app/build/outputs/bundle/release/app-release.aab"
  OUT="$BUILDS_DIR/TallyBack-v${VERSION}-c${VERSION_CODE}.aab"
fi

cp "$SRC" "$OUT"
if [ -x "$JAVA_HOME/bin/jarsigner" ]; then
  "$JAVA_HOME/bin/jarsigner" -verify "$OUT" >/dev/null
  echo "✓ Verified JAR signature on $OUT"
fi

echo ""
echo "✓ Android build ready: $OUT ($(du -h "$OUT" | awk '{print $1}'))"
echo "  Embedded API URL: $EXPO_PUBLIC_API_URL"
