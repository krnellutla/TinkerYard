#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "=== 1/2 Building iOS App Store Archive ==="
bash "$SCRIPT_DIR/build-ios.sh" "$@"

echo ""
echo "=== 2/2 Building Google Play Android AAB ==="
bash "$SCRIPT_DIR/build-android.sh"

echo ""
echo "=== All Local Release Artifacts ==="
ls -lh "$SCRIPT_DIR/../builds"
