#!/bin/bash
# Builds dist/PressForge.app and dist/PressForge-<version>-mac-<intel|apple>.dmg on a Mac. SPDX-License-Identifier: AGPL-3.0-only
# Usage: bash tools/build-mac.sh [intel|apple]
set -euo pipefail
kind="${1:-intel}"; version=45.8.2
case "$kind" in
  intel) arch=x64; sha=5f24b6b10fdc4c40ca1ff4927cc4f7f29a3743f63230a4970d10c282f5b8ab2f ;;
  apple) arch=arm64; sha=4b70082b29acbb746d1a0d4f20290ca7f988f2c07a29a2082b2b3b88bac79b1e ;;
  *) echo "Choose intel or apple."; exit 1 ;;
esac
cd "$(dirname "$0")/.."; root="$PWD"; dist="$root/dist"; app="$dist/PressForge.app"; mkdir -p "$dist"
same() { [ -f "$1" ] && [ "$(shasum -a 256 "$1" | cut -d' ' -f1)" = "$2" ]; }
get() { same "$2" "$3" && return; curl -fsSL --retry 3 -o "$2.part" "$1"; same "$2.part" "$3" || { rm "$2.part"; echo "$(basename "$2") does not match its checksum."; exit 1; }; mv "$2.part" "$2"; }

zip="$dist/electron-v$version-darwin-$arch.zip"
get "https://github.com/electron/electron/releases/download/v$version/$(basename "$zip")" "$zip" "$sha"
# The background remover: the same files and checksums as on Windows, read from get-ai.ps1.
mkdir -p app/vendor; ort=$(sed -n "s/^\$ort = '\(.*\)'.*/\1/p" tools/get-ai.ps1)
sed -n "s/^ *@(\(['\"]\)\([^'\"]*\)['\"], ['\"]\([^'\"]*\)['\"], '\([0-9a-f]\{64\}\)').*/\2 \3 \4/p" tools/get-ai.ps1 | while read -r name url sum; do get "${url/\$ort/$ort}" "app/vendor/$name" "$sum"; done
[ "$(ls app/vendor | wc -l)" -ge 4 ] || { echo 'The background remover is not complete.'; exit 1; }
[ -z "${PF_ONLY_GET:-}" ] || exit 0

work="$dist/mac"; rm -rf "$work" "$app"; mkdir -p "$work"; ditto -xk "$zip" "$work"; mv "$work/Electron.app" "$app"
v=$(sed -n 's/.*"version": "\([0-9.]*\)".*/\1/p' package.json); id=org.pressforge.PressForge
set_() { /usr/libexec/PlistBuddy -c "Set :$2 $3" "$1" 2>/dev/null || /usr/libexec/PlistBuddy -c "Add :$2 string $3" "$1"; }

# The helpers are found by name, so they are renamed with the program.
for kind_ in '' ' (GPU)' ' (Plugin)' ' (Renderer)'; do
  from="$app/Contents/Frameworks/Electron Helper$kind_.app"; to="$app/Contents/Frameworks/PressForge Helper$kind_.app"; [ -d "$from" ] || continue
  mv "$from" "$to"; mv "$to/Contents/MacOS/Electron Helper$kind_" "$to/Contents/MacOS/PressForge Helper$kind_"; p="$to/Contents/Info.plist"
  set_ "$p" CFBundleExecutable "PressForge Helper$kind_"; set_ "$p" CFBundleName "PressForge Helper$kind_"; set_ "$p" CFBundleDisplayName "PressForge Helper$kind_"
  set_ "$p" CFBundleIdentifier "$id.helper$(echo "$kind_" | tr -d ' ()')"
done
mv "$app/Contents/MacOS/Electron" "$app/Contents/MacOS/PressForge"; p="$app/Contents/Info.plist"
set_ "$p" CFBundleExecutable PressForge; set_ "$p" CFBundleName PressForge; set_ "$p" CFBundleDisplayName PressForge; set_ "$p" CFBundleIdentifier "$id"
set_ "$p" CFBundleShortVersionString "$v"; set_ "$p" CFBundleVersion "$v"; set_ "$p" CFBundleIconFile pressforge.icns; set_ "$p" LSApplicationCategoryType public.app-category.graphics-design; set_ "$p" NSHumanReadableCopyright "PressForge contributors, AGPL-3.0"

# The kinds of file it opens. Only its own are taken over; the others just list it under Open With.
/usr/libexec/PlistBuddy -c 'Delete :CFBundleDocumentTypes' "$p" 2>/dev/null || true; /usr/libexec/PlistBuddy -c 'Add :CFBundleDocumentTypes array' "$p"; n=0
kind_of() { local b=":CFBundleDocumentTypes:$n" i=0; /usr/libexec/PlistBuddy -c "Add $b dict" -c "Add $b:CFBundleTypeName string $1" -c "Add $b:CFBundleTypeRole string $2" -c "Add $b:LSHandlerRank string $3" -c "Add $b:CFBundleTypeExtensions array" "$p"; shift 3; for x in "$@"; do /usr/libexec/PlistBuddy -c "Add $b:CFBundleTypeExtensions:$i string $x" "$p"; i=$((i+1)); done; n=$((n+1)); }
kind_of 'PressForge design' Editor Owner pforge
kind_of 'Publisher file' Editor Alternate pub
kind_of 'PowerPoint slideshow' Editor Alternate pptx ppt ppsx pps potx pot pptm
kind_of 'PDF file' Viewer Alternate pdf
kind_of 'Illustrator file' Viewer Alternate ai

set="$work/pressforge.iconset"; mkdir "$set"
for s in 16 32 128 256 512; do sips -z $s $s tools/setup/mac-icon.png --out "$set/icon_${s}x$s.png" >/dev/null; sips -z $((s*2)) $((s*2)) tools/setup/mac-icon.png --out "$set/icon_${s}x$s@2x.png" >/dev/null; done
iconutil -c icns "$set" -o "$app/Contents/Resources/pressforge.icns"; rm -f "$app/Contents/Resources/electron.icns" "$app/Contents/Resources/default_app.asar"

to="$app/Contents/Resources/app"; mkdir -p "$to/desktop"; cp -R app "$to/"; cp package.json LICENSE NOTICE.md README.md "$to/"; cp "$work/LICENSE" "$to/LICENSE.electron.txt"
for f in desktop/*.cjs; do case "$f" in *test.cjs|*stub.cjs) ;; *) cp "$f" "$to/desktop/" ;; esac; done
find "$app" -name .DS_Store -delete

# Without an Apple developer account the program can only be signed for itself. macOS then asks people to allow it once.
codesign --force --deep --sign - "$app"; codesign --verify --deep --strict "$app"

disk="$work/disk"; mkdir "$disk"; cp -R "$app" "$disk/"; ln -s /Applications "$disk/Applications"; out="$dist/PressForge-$v-mac-$kind.dmg"; rm -f "$out"
for i in 1 2 3; do hdiutil create -volname PressForge -srcfolder "$disk" -fs HFS+ -format UDZO -ov "$out" >/dev/null && break; sleep 5; done
hdiutil verify "$out" >/dev/null; rm -rf "$work"; echo "Built $out ($(($(stat -f %z "$out") / 1000000)) MB)"
