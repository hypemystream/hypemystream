#!/usr/bin/env bash
# make-dmg.sh <path/to/App.app> <out.dmg> <volume name>
# Builds a zlib-compressed UDIF .dmg (HFS+) on Linux:
#   mkfs.hfsplus (hfsprogs 540.1.linux3) + hfsplus/dmg (mozilla/libdmg-hfsplus).
# Symlinks are cloned (hfsplus -s clone_link), Unix mode bits (incl. +x) are copied
# from the source tree, and an /Applications -> /Applications symlink is added.
# Env: DMG_COMPRESSION (default zlib), DMG_LEVEL (optional), KEEP_IMG=1 keeps the raw .hfs image.
set -euo pipefail

TOOLS="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)/bin"
MKFS="$TOOLS/mkfs.hfsplus"; HFSPLUS="$TOOLS/hfsplus"; DMG="$TOOLS/dmg"

[ $# -eq 3 ] || { echo "usage: $0 <path/to/App.app> <out.dmg> <volume name>" >&2; exit 2; }
APP="$(readlink -f "$1")"; OUT="$2"; VOL="$3"
[ -d "$APP" ] || { echo "error: $APP is not a directory" >&2; exit 1; }
APPNAME="$(basename "$APP")"
case "$APPNAME" in *.app) ;; *) echo "warning: $APPNAME does not end in .app" >&2 ;; esac
[ ${#VOL} -le 27 ] || echo "warning: volume name longer than 27 chars may be truncated in Finder" >&2

# Paths are handled in 1024-byte buffers by hfsplus; refuse anything that could overflow.
longest=$(cd "$APP" && find . -print | awk '{ if (length($0) > m) m = length($0) } END { print m+0 }')
[ "$longest" -lt 900 ] || { echo "error: a path inside the bundle is $longest chars (limit ~900)" >&2; exit 1; }
# Special files (sockets, fifos, devices) are not supported by hfsplus addall.
if [ -n "$(find "$APP" ! -type f ! -type d ! -type l -print -quit)" ]; then
  echo "error: bundle contains special files" >&2; exit 1
fi
# Hard links would be duplicated (harmless, but larger). Absolute symlinks are kept verbatim.
abs_links=$(find "$APP" -type l -lname '/*' | wc -l)
[ "$abs_links" -eq 0 ] || echo "warning: $abs_links absolute symlink(s) in bundle; they will point at the target Mac's filesystem" >&2

# Size: apparent bytes + 4 KiB per entry (block rounding + catalog) , +25% headroom, +16 MiB, rounded to 1 MiB.
bytes=$(du -sb --apparent-size "$APP" | cut -f1)
entries=$(find "$APP" | wc -l)
size=$(( (bytes + entries * 4096) * 125 / 100 + 16 * 1024 * 1024 ))
size=$(( (size + 1048575) / 1048576 * 1048576 ))

WORK="$(mktemp -d "${TMPDIR:-/tmp}/make-dmg.XXXXXX")"
trap 'rm -rf "$WORK"' EXIT
IMG="$WORK/volume.hfs"
LOG="$WORK/hfsplus.log"

echo "[make-dmg] $APPNAME: $bytes bytes, $entries entries -> HFS+ image $((size / 1048576)) MiB"
truncate -s "$size" "$IMG"
"$MKFS" -v "$VOL" "$IMG" >/dev/null

"$HFSPLUS" "$IMG" mkdir "/$APPNAME" >>"$LOG" 2>&1
# -s clone_link: store symlinks as symlinks; -m no: no hard-coded special permission overrides.
if ! "$HFSPLUS" -s clone_link -m no "$IMG" addall "$APP" "/$APPNAME" >>"$LOG" 2>&1; then
  tail -20 "$LOG" >&2; echo "error: hfsplus addall failed" >&2; exit 1
fi
"$HFSPLUS" "$IMG" symlink /Applications /Applications >>"$LOG" 2>&1
# Top-level folder mode
"$HFSPLUS" "$IMG" chmod 755 "/$APPNAME" >>"$LOG" 2>&1

# Verify: extract the volume back and compare type, mode bits (files/dirs), link targets and sizes.
# Set VERIFY=0 to skip (needs free space roughly equal to the app size).
src_links=$(find "$APP" -type l | wc -l)
if [ "${VERIFY:-1}" = 1 ]; then
  mkdir "$WORK/x"
  "$HFSPLUS" "$IMG" extractall / "$WORK/x" >>"$LOG" 2>&1
  manifest() { (cd "$1" && find . -mindepth 1 \( -type l -printf '%y %P -> %l\n' \) -o \( -type d -printf '%y %m %P\n' \) -o \( -type f -printf '%y %m %s %P\n' \) | LC_ALL=C sort); }
  if ! diff <(manifest "$APP") <(manifest "$WORK/x/$APPNAME") >"$WORK/diff" ; then
    head -20 "$WORK/diff" >&2; echo "error: image content differs from source bundle" >&2; exit 1
  fi
  [ "$(readlink "$WORK/x/Applications")" = /Applications ] || { echo "error: /Applications link missing" >&2; exit 1; }
  rm -rf "$WORK/x"
  echo "[make-dmg] verified: image matches source (types, modes, sizes, $src_links symlink targets)"
fi

args=(-c "${DMG_COMPRESSION:-zlib}")
[ -n "${DMG_LEVEL:-}" ] && args+=(-l "$DMG_LEVEL")
mkdir -p "$(dirname "$OUT")"
"$DMG" "${args[@]}" build "$IMG" "$OUT" >/dev/null
[ "${KEEP_IMG:-0}" = 1 ] && cp "$IMG" "${OUT%.dmg}.hfs"
echo "[make-dmg] wrote $OUT ($(du -h "$OUT" | cut -f1)); $src_links symlinks preserved + /Applications"
