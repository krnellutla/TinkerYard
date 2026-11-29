#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
CRED_DIR="$MOBILE_DIR/credentials"
ANDROID_DIR="$CRED_DIR/android"
IOS_DIR="$CRED_DIR/ios"

mkdir -p "$ANDROID_DIR" "$IOS_DIR"

resolve_keytool() {
  local candidates=(
    "$HOME/.local/jdks/temurin-17/Contents/Home/bin/keytool"
    "$HOME/.local/jdks/temurin-21/Contents/Home/bin/keytool"
    "/usr/local/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home/bin/keytool"
    "/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home/bin/keytool"
    "/usr/local/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home/bin/keytool"
    "/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home/bin/keytool"
  )
  local j17 j21
  j17="$(/usr/libexec/java_home -v 17 2>/dev/null || true)"
  j21="$(/usr/libexec/java_home -v 21 2>/dev/null || true)"
  [ -n "$j17" ] && candidates+=("$j17/bin/keytool")
  [ -n "$j21" ] && candidates+=("$j21/bin/keytool")
  candidates+=("/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool")

  local cmd_kt
  cmd_kt="$(command -v keytool || true)"
  [ -n "$cmd_kt" ] && candidates+=("$cmd_kt")

  for c in "${candidates[@]}"; do
    if [ -n "$c" ] && [ -x "$c" ] && "$c" -help >/dev/null 2>&1; then
      echo "$c"
      return 0
    fi
  done
  return 1
}

# 1. Android Upload Keystore (.jks)
KEYSTORE_FILE="$ANDROID_DIR/upload-keystore.jks"
PROPS_FILE="$ANDROID_DIR/keystore.properties"

if [ -f "$KEYSTORE_FILE" ] && [ -f "$PROPS_FILE" ]; then
  echo "✓ Existing Android keystore preserved at $KEYSTORE_FILE"
  if KEYTOOL_BIN="$(resolve_keytool)"; then
    STORE_PASS="$(grep '^storePassword=' "$PROPS_FILE" | cut -d= -f2-)"
    SHA256_LINE="$("$KEYTOOL_BIN" -list -v -keystore "$KEYSTORE_FILE" -alias tallyback-upload -storepass "$STORE_PASS" 2>/dev/null | grep -i "SHA256:" || true)"
    [ -n "$SHA256_LINE" ] && echo "  Upload Key $SHA256_LINE"
  fi
else
  if ! KEYTOOL_BIN="$(resolve_keytool)"; then
    echo "✗ Working keytool not found (macOS /usr/bin/keytool stub requires a real JDK)."
    echo "  Install JDK 17 once via Homebrew: brew install openjdk@17"
    exit 1
  fi

  PASS="$(node -e 'console.log(require("crypto").randomBytes(18).toString("base64url"))')"
  "$KEYTOOL_BIN" -genkeypair -v -storetype PKCS12 \
    -keystore "$KEYSTORE_FILE" \
    -alias tallyback-upload \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$PASS" -keypass "$PASS" \
    -dname "CN=TallyBack, OU=TinkerYard, O=TinkerYard, L=Singapore, ST=SG, C=SG"

  cat > "$PROPS_FILE" <<EOF
storeFile=upload-keystore.jks
storePassword=$PASS
keyAlias=tallyback-upload
keyPassword=$PASS
EOF
  chmod 600 "$KEYSTORE_FILE" "$PROPS_FILE"
  echo "✓ Generated Play Store upload keystore at $KEYSTORE_FILE"
  SHA256_LINE="$("$KEYTOOL_BIN" -list -v -keystore "$KEYSTORE_FILE" -alias tallyback-upload -storepass "$PASS" 2>/dev/null | grep -i "SHA256:" || true)"
  [ -n "$SHA256_LINE" ] && echo "  Upload Key $SHA256_LINE"
  echo "  NOTE: Once Play App Signing is active, also copy Google Play's App Signing SHA-256 into assetlinks.json."
  echo "  IMPORTANT: Back up $ANDROID_DIR securely outside the repository!"
fi

# 2. iOS ExportOptions.plist template
PLIST_FILE="$IOS_DIR/ExportOptions.plist"
if [ -f "$PLIST_FILE" ]; then
  echo "✓ Existing iOS ExportOptions.plist preserved at $PLIST_FILE"
else
  cat > "$PLIST_FILE" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>method</key>
  <string>app-store-connect</string>
  <key>signingStyle</key>
  <string>automatic</string>
  <key>teamID</key>
  <string>YOUR_APPLE_TEAM_ID</string>
  <key>uploadSymbols</key>
  <true/>
</dict>
</plist>
EOF
  echo "✓ Created iOS template at $PLIST_FILE"
  echo "  Replace YOUR_APPLE_TEAM_ID with your 10-character Apple Developer Team ID to enable automated .xcarchive/.ipa signing."
fi
