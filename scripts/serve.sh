#!/usr/bin/env bash
# Builds the client and serves yomi-srs on http://localhost:4717.
# Started at login from Hyprland, where nvm's node is not on PATH yet.
set -euo pipefail
cd "$(dirname "$0")/.."
export NVM_DIR="$HOME/.nvm"
# shellcheck source=/dev/null
[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
pnpm -s build
NODE_ENV=production exec node --disable-warning=ExperimentalWarning server/main.ts
