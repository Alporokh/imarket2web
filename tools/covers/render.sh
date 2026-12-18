#!/usr/bin/env bash
# Render a cover template to 1200x800 PNG files with headless Chrome, one per language,
# then convert to JPEG. Usage: bash tools/covers/render.sh business-plan-cover business-poland-cover
#   $1 = template name in tools/covers (without .html)
#   $2 = output base name in images/insights (gets -en/-pl/-uk/-ru.jpg)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
chrome="${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}"
tmp="$(mktemp -d)"
for lang in en pl uk ru; do
  url="file:///$(cygpath -m "$here/$1.html")#$lang"
  "$chrome" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --window-size=1200,800 --virtual-time-budget=3000 \
    --screenshot="$(cygpath -w "$tmp/$lang.png")" "$url" >/dev/null 2>&1
  python -I -c "import sys; from PIL import Image; Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2], quality=86, optimize=True, progressive=True)" \
    "$(cygpath -w "$tmp/$lang.png")" "$(cygpath -w "$root/images/insights/$2-$lang.jpg")"
  echo "images/insights/$2-$lang.jpg"
done
rm -rf "$tmp"
