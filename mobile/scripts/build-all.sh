#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

IOS_ARGS=()
ANDROID_ARGS=()

for arg in "$@"; do
  case "$arg" in
    --clean)
      IOS_ARGS+=("--clean")
      ANDROID_ARGS+=("--clean")
      ;;
    --upload|--open)
      IOS_ARGS+=("$arg")
      ;;
    *)
      echo "Unknown flag for build-all.sh: $arg (supported: --clean, --upload, --open)"
      exit 1
      ;;
  esac
done

echo "=== 1/2 Building iOS App Store Archive ==="
bash "$SCRIPT_DIR/build-ios.sh" "${IOS_ARGS[@]}"

echo ""
echo "=== 2/2 Building Google Play Android AAB ==="
bash "$SCRIPT_DIR/build-android.sh" "${ANDROID_ARGS[@]}"

echo ""
echo "=== All Local Release Artifacts ==="
ls -lh "$SCRIPT_DIR/../builds"
