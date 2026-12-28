#!/bin/sh
# Tibeb KSS one-line installer for macOS, Linux and WSL.
#   curl -fsSL https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/install.sh | sh
# Extra options can be added:  ... | sh -s -- --reset --no-open
set -eu
URL="${TIBEB_GET_URL:-https://raw.githubusercontent.com/joeyanil/Tibeb-kss-hackathon/main/get.mjs}"

# shows the one command that installs Node.js on this computer
node_help() {
  if [ "$(uname -s)" = Darwin ]; then
    cmd='f=$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -o '\''node-v[0-9.]*\.pkg'\'') && curl -fLo "/tmp/$f" "https://nodejs.org/dist/latest-v24.x/$f" && sudo installer -pkg "/tmp/$f" -target /'
  else
    cmd='curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash && . "$HOME/.nvm/nvm.sh" && nvm install 24'
  fi
  printf '  Install it with this one command, then run the Tibeb command again:\n\n    %s\n\n' "$cmd" >&2
}

if ! command -v node >/dev/null 2>&1; then
  printf '\n  Node.js is not installed.\n' >&2
  node_help
  exit 1
fi
if ! node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=12)?0:1)'; then
  printf '\n  Node.js 22.12 or newer is needed (you have %s).\n' "$(node -v)" >&2
  node_help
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
