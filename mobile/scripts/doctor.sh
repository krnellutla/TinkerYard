#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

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

# 3. CocoaPods (iOS native modules)
if command -v pod >/dev/null 2>&1; then
  ok "CocoaPods: $(pod --version)"
else
  fail "CocoaPods ('pod') missing — required to build iOS locally. Fix: brew install cocoapods"
fi

# 4. JDK 17 or 21 (Android Gradle)
find_jdk() {
  local candidates=(
    "/usr/local/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
    "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home"
    "/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
    "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home"
  )
  for c in "${candidates[@]}"; do
    if [ -x "$c/bin/java" ]; then
      echo "$c"
      return 0
    fi
  done
  local v17 v21
  v17="$(/usr/libexec/java_home -v 17 2>/dev/null || true)"
  if [ -n "$v17" ] && [ -x "$v17/bin/java" ]; then echo "$v17"; return 0; fi
  v21="$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
  if [ -n "$v21" ] && [ -x "$v21/bin/java" ]; then echo "$v21"; return 0; fi
  return 1
}

if JDK_PATH="$(find_jdk)"; then
  ok "Android JDK: $JDK_PATH ($("$JDK_PATH/bin/java" -version 2>&1 | head -n 1))"
else
  if [ -x "/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/java" ]; then
    JBR_VER="$("/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/java" -version 2>&1 | head -n 1)"
    warn "Only Android Studio JBR found ($JBR_VER). React Native Gradle 8.x needs JDK 17 or 21. Fix: brew install openjdk@17"
  else
    fail "JDK 17 or 21 missing for Android Gradle builds. Fix: brew install openjdk@17"
  fi
fi

# 5. Android SDK
SDK_DIR="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [ -d "$SDK_DIR/platform-tools" ]; then
  ok "Android SDK: $SDK_DIR"
else
  fail "Android SDK not found at $SDK_DIR."
fi

# 6. Signing assets
if [ -f "$MOBILE_DIR/credentials/android/keystore.properties" ]; then
  ok "Android keystore: credentials/android/keystore.properties present"
else
  warn "Android release keystore not created yet. Run: npm run release:setup-signing"
fi

if [ -f "$MOBILE_DIR/credentials/ios/ExportOptions.plist" ]; then
  if grep -q "YOUR_APPLE_TEAM_ID" "$MOBILE_DIR/credentials/ios/ExportOptions.plist"; then
    warn "iOS ExportOptions.plist has placeholder YOUR_APPLE_TEAM_ID (edit it for auto-.ipa export, or open the .xcarchive in Xcode Organizer)."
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
