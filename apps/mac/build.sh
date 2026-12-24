#!/bin/bash
# Builds the Mac app and its zip into apps/mac/build. Needs a Mac with the Xcode command line tools,
# Node, and the public build of the page: npm run build:public
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
page="${1:-$here/../../dist-public}"
page="$(cd "$page" && pwd)"
cd "$here"

name='Home Sweet Home'
out=build
app="$out/$name.app"
minimum="$(plutil -extract LSMinimumSystemVersion raw -o - Info.plist)"

if ! grep -q "Content-Security-Policy: .*script-src 'self';" "$page/_headers"; then
  echo "The page in $page has no security policy." >&2
  exit 1
fi

rm -rf "$out"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"

for arch in arm64 x86_64; do
  xcrun --sdk macosx swiftc -swift-version 5 -parse-as-library -O -wmo \
    -module-name HomeSweetHome -target "$arch-apple-macosx$minimum" \
    -o "$out/$arch" ./*.swift
done
lipo -create -output "$app/Contents/MacOS/$name" "$out/arm64" "$out/x86_64"

cp -R "$page" "$app/Contents/Resources/page"
# The app brings all files itself.
rm -f "$app/Contents/Resources/page/sw.js"
node icon.mjs "$out/icon.iconset"
iconutil -c icns -o "$app/Contents/Resources/icon.icns" "$out/icon.iconset"
cp Info.plist "$app/Contents/Info.plist"
plutil -replace CFBundleVersion -string "${BUILD_NUMBER:-1}" "$app/Contents/Info.plist"
plutil -lint "$app/Contents/Info.plist"

# Signed without a certificate: enough to run, not enough to spare people the first warning.
xattr -cr "$app"
codesign --force --deep --options runtime -s - "$app"
ditto -c -k --keepParent "$app" "$out/Home-Sweet-Home-mac.zip"
echo "Built $app"
