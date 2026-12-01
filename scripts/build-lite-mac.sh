#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="MathPath"
OUT_DIR="$ROOT_DIR/release"
APP_BUNDLE="$OUT_DIR/$APP_NAME.app"
DMG_PATH="$OUT_DIR/MathPath-1.0.0-arm64.dmg"
ZIP_PATH="$OUT_DIR/MathPath-1.0.0-arm64-mac.zip"

cd "$ROOT_DIR"
npm run build

rm -rf "$OUT_DIR"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources/dist"

cp -R "$ROOT_DIR/dist/"* "$APP_BUNDLE/Contents/Resources/dist/"

cat > "$APP_BUNDLE/Contents/Info.plist" << 'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleExecutable</key>
  <string>MathPath</string>
  <key>CFBundleIdentifier</key>
  <string>com.jigyasukalyan.mathpath.desktop</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>MathPath</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

swiftc -O -target arm64-apple-macosx13.0 \
  "$ROOT_DIR/native-mac/MathPathLite.swift" \
  -framework AppKit \
  -framework WebKit \
  -framework UniformTypeIdentifiers \
  -o "$APP_BUNDLE/Contents/MacOS/$APP_NAME"

codesign --force --deep --sign - "$APP_BUNDLE" 2>/dev/null || true

# Create compact compressed DMG and ZIP (< 5 MB!)
STAGING="$(mktemp -d)"
cp -R "$APP_BUNDLE" "$STAGING/"
ln -s /Applications "$STAGING/Applications"
hdiutil create -volname "MathPath" -srcfolder "$STAGING" -ov -format UDZO -imagekey zlib-level=9 "$DMG_PATH" >/dev/null
rm -rf "$STAGING"

(cd "$OUT_DIR" && zip -r -9 -q "$(basename "$ZIP_PATH")" "$APP_NAME.app")

ls -lh "$OUT_DIR"
