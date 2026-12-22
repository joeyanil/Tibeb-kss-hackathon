#!/bin/sh
# Tibeb KSS one-line installer for macOS, Linux and WSL.
#   curl -fsSL https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/install.sh | sh
# Extra options can be added:  ... | sh -s -- --reset --no-open
set -eu
URL="${TIBEB_GET_URL:-https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/get.mjs}"

if ! command -v node >/dev/null 2>&1; then
  printf '\n  Node.js is not installed.\n  Install the LTS version from https://nodejs.org, then run this command again.\n\n' >&2
  exit 1
fi
MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [ "$MAJOR" -lt 20 ]; then
  printf '\n  Node.js 20 or newer is needed (you have %s).\n  Install the LTS version from https://nodejs.org, then run this command again.\n\n' "$(node -v)" >&2
  exit 1
fi

TMP="$(mktemp -d 2>/dev/null || mktemp -d -t tibeb)"
trap 'rm -rf "$TMP"' EXIT
if ! curl -fsSL "$URL" -o "$TMP/get.mjs"; then
  printf '\n  Could not download the installer from GitHub.\n  Check your connection. If the repository is still private, ask Joey for access.\n\n' >&2
  exit 1
fi
# keep the keyboard connected, even when this script itself came through a pipe (and still work when no terminal exists)
if ( : < /dev/tty ) 2>/dev/null; then node "$TMP/get.mjs" "$@" < /dev/tty; else node "$TMP/get.mjs" "$@"; fi
