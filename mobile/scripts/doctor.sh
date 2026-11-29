#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-en_US.UTF-8}"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ERRORS=0
WARNINGS=0

ok() { echo "  ✓ $1"; }
warn() { echo "  ! $1"; WARNINGS=$((WARNINGS + 1)); }
fail() { echo "  ✗ $1"; ERRORS=$((ERRORS + 1)); }

echo "TallyBack Mobile — Local Release Doctor"
echo "======================================="

# 1. Node
if command -v node >/dev/null 2>&1; then
  ok "Node: $(node -v)"
else
  fail "Node.js 20+ not found in PATH."
fi

# 2. Xcode (iOS)
if command -v xcodebuild >/dev/null 2>&1; then
  ok "Xcode: $(xcodebuild -version | tr '\n' ' ' | xargs)"
else
  fail "Xcode not found. Install Xcode from the Mac App Store."
fi

# 3. Apple Signing Identities
if command -v security >/dev/null 2>&1; then
  ID_OUT="$(security find-identity -v -p codesigning 2>/dev/null || true)"
  if echo "$ID_OUT" | grep -Eq '1\) '; then
    ok "Apple codesigning identity present in Keychain"
  else
    warn "No Apple codesigning identity in Keychain (Xcode -> Settings -> Accounts -> Manage Certificates)"
  fi
fi

# 4. CocoaPods (iOS native modules)
if command -v pod >/dev/null 2>&1; then
  ok "CocoaPods: $(pod --version)"
else
  fail "CocoaPods ('pod') missing — required to build iOS locally. Fix: brew install cocoapods"
fi

# 5. JDK 17 or 21 (Android Gradle)
is_jdk_17_or_21() {
  local java_home="$1"
  [ -n "$java_home" ] && [ -x "$java_home/bin/java" ] || return 1
  "$java_home/bin/java" -version 2>&1 | grep -Eq 'version "(17|21)\.'
}

find_jdk() {
  local candidates=(
    "${JAVA_HOME:-}"
    "$HOME/.local/jdks/temurin-17/Contents/Home"
    "$HOME/.local/jdks/temurin-21/Contents/Home"
    "/usr/local/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
    "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
    "/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
    "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
    "$(/usr/libexec/java_home -v 17 2>/dev/null || true)"
    "$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
  )
  for c in "${candidates[@]}"; do
    if is_jdk_17_or_21 "$c"; then
      echo "$c"
      return 0
    fi
  done
  return 1
}

if JDK_PATH="$(find_jdk)"; then
  ok "Android JDK: $JDK_PATH ($("$JDK_PATH/bin/java" -version 2>&1 | head -n 1))"
else
  if [ -x "/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/java" ]; then
    JBR_VER="$("/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/java" -version 2>&1 | head -n 1)"
    fail "Only Android Studio JBR found ($JBR_VER). React Native Gradle 8.x needs JDK 17 or 21. Fix: brew install openjdk@17"
  else
    fail "JDK 17 or 21 missing for Android Gradle builds. Fix: brew install openjdk@17"
  fi
fi

# 6. Android SDK & Required Expo SDK 53 / RN 0.79 Packages
SDK_DIR="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [ -d "$SDK_DIR/platform-tools" ]; then
  ok "Android SDK root: $SDK_DIR"
  if [ -d "$SDK_DIR/platforms/android-35" ]; then
    ok "Android Platform 35 installed"
  else
    fail "Android SDK missing platforms;android-35. Install via Android Studio SDK Manager or sdkmanager \"platforms;android-35\""
  fi
  if compgen -G "$SDK_DIR/build-tools/35.*" >/dev/null 2>&1; then
    ok "Android Build-Tools 35.x installed"
  else
    fail "Android SDK missing build-tools;35.0.0. Install via Android Studio SDK Manager or sdkmanager \"build-tools;35.0.0\""
  fi
  if compgen -G "$SDK_DIR/ndk/*" >/dev/null 2>&1; then
    ok "Android NDK installed"
  else
    fail "Android NDK missing (required by newArchEnabled: true). Install via SDK Manager: NDK (Side by side) 27.1.12297006 + CMake"
  fi
else
  fail "Android SDK not found at $SDK_DIR."
fi

# 7. Signing assets
if [ -f "$MOBILE_DIR/credentials/android/keystore.properties" ]; then
  ok "Android keystore: credentials/android/keystore.properties present"
else
  warn "Android release keystore not created yet. Run: npm run release:setup-signing"
fi

if [ -f "$MOBILE_DIR/credentials/ios/ExportOptions.plist" ]; then
  if grep -q "YOUR_APPLE_TEAM_ID" "$MOBILE_DIR/credentials/ios/ExportOptions.plist"; then
    warn "iOS ExportOptions.plist has placeholder YOUR_APPLE_TEAM_ID (edit it for TestFlight .xcarchive/.ipa signing)"
  else
    ok "iOS ExportOptions.plist configured"
  fi
else
  warn "iOS ExportOptions.plist not created yet. Run: npm run release:setup-signing"
fi

echo ""
if [ "$ERRORS" -gt 0 ]; then
  echo "Doctor finished with $ERRORS blocker(s) and $WARNINGS warning(s)."
  exit 1
fi
echo "Doctor finished: 0 blockers, $WARNINGS warning(s)."
