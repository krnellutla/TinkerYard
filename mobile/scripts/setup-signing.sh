#!/usr/bin/env bash
set -euo pipefail

export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
CRED_DIR="$MOBILE_DIR/credentials"
ANDROID_DIR="$CRED_DIR/android"
IOS_DIR="$CRED_DIR/ios"

mkdir -p "$ANDROID_DIR" "$IOS_DIR"

# 1. Android Upload Keystore (.jks)
KEYSTORE_FILE="$ANDROID_DIR/upload-keystore.jks"
PROPS_FILE="$ANDROID_DIR/keystore.properties"

if [ -f "$KEYSTORE_FILE" ] && [ -f "$PROPS_FILE" ]; then
  echo "✓ Existing Android keystore preserved at $KEYSTORE_FILE"
else
  KEYTOOL_BIN="$(command -v keytool || true)"
  if [ -z "$KEYTOOL_BIN" ] || [ ! -x "$KEYTOOL_BIN" ]; then
    if [ -x "/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool" ]; then
      KEYTOOL_BIN="/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool"
    fi
  fi
  if [ -z "$KEYTOOL_BIN" ]; then
    echo "✗ keytool not found. Install JDK 17 (brew install openjdk@17) first."
    exit 1
  fi

  PASS="$(LC_ALL=C tr -dc 'A-Za-z0-9' </dev/urandom | head -c 24 || echo "TallyBackKey2026Store")"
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
  <key>uploadBitcode</key>
  <false/>
  <key>uploadSymbols</key>
  <true/>
</dict>
</plist>
EOF
  echo "✓ Created iOS template at $PLIST_FILE"
  echo "  Replace YOUR_APPLE_TEAM_ID with your 10-character Apple Developer Team ID to enable automated .ipa export."
fi
