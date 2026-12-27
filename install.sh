#!/bin/zsh
# Puts Kumoro in Applications. Run it again to update.
set -euo pipefail
stop() { echo "$1" >&2; exit 1 }
[[ "$(uname -m)" == arm64 ]] || stop "Kumoro needs an Apple silicon Mac."
(( $(sw_vers -productVersion | cut -d. -f1) >= 14 )) || stop "Kumoro needs macOS 14 or later."
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
zip=${KUMORO_ZIP:-https://github.com/SatyamSaitama/kumoro/releases/latest/download/Kumoro.zip}
echo "Downloading Kumoro…"
curl -fsL --retry 3 "$zip" -o "$work/Kumoro.zip" && curl -fsL --retry 3 "$zip.sha256" -o "$work/Kumoro.zip.sha256" ||
  stop "Couldn't download Kumoro. Check your internet connection and run this line again."
(cd "$work" && shasum -a 256 -c --status Kumoro.zip.sha256) || stop "The download was damaged. Please run this line again."
ditto -x -k "$work/Kumoro.zip" "$work/ready"
codesign --verify --strict "$work/ready/Kumoro.app" || stop "The download was damaged. Please run this line again."
app="$work/ready/Kumoro.app"

apps=${KUMORO_APPS:-/Applications}
if [[ -d "$apps/Kumoro.app" ]]; then
  # -a: also when Kumoro itself started this, to update.
  pkill -TERM -a -f "$apps/Kumoro.app/Contents/MacOS/" 2>/dev/null && sleep 2 || true
  mkdir -p "$HOME/.Trash"
  mv "$apps/Kumoro.app" "$HOME/.Trash/Kumoro $(date +%Y-%m-%d-%H%M%S).app"
fi
ditto "$app" "$apps/Kumoro.app"
echo "Kumoro is installed in $apps."
[[ -n "${KUMORO_APPS:-}" ]] || open "$apps/Kumoro.app"
