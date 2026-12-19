#!/bin/sh
set -eu

cd "$(dirname "$0")/../apps/desktop/assets"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/Foundry.iconset"

"${ICTOOL:-ictool}" foundry.icon --export-image --output-file "$work/icon.png" \
  --platform macOS --rendition Default --width 1024 --height 1024 --scale 1

# Icon Composer exports edge-to-edge artwork. Inset each ICNS size on a transparent canvas.
for size in 16 32 128 256 512; do
  for scale in 1 2; do
    pixels=$((size * scale))
    case "$pixels" in
      16) body=14 ;;
      32) body=28 ;;
      64) body=52 ;;
      128) body=104 ;;
      256) body=206 ;;
      512) body=412 ;;
      1024) body=824 ;;
    esac
    suffix=""
    if [ "$scale" = 2 ]; then suffix="@2x"; fi
    sips -z "$body" "$body" -p "$pixels" "$pixels" "$work/icon.png" \
      --out "$work/Foundry.iconset/icon_${size}x${size}${suffix}.png" >/dev/null
  done
done
iconutil -c icns "$work/Foundry.iconset" -o foundry.icns
sips -z 64 64 "$work/icon.png" --out ../../web/public/favicon.png >/dev/null
cp "$work/icon.png" icon.png
