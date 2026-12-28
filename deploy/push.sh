#!/usr/bin/env bash
# Builds the game and sends it to a server that already has ~/tidepeak/.env (REFEREE_KEY and TEST_WALLET) and a front proxy.
set -euo pipefail; cd "$(dirname "$0")/.."; HOST=${HOST:?where to, as an ssh name}; SITE=${SITE:-https://tidepeak.timidan.xyz}
npx tsc --noEmit; rm -rf dist; VITE_RELAY=${SITE/http/ws}/server npx vite build --logLevel error; python3 tools/pack.py > /dev/null
ssh "$HOST" 'mkdir -p ~/tidepeak/site ~/tidepeak/app'
# only the files the server doesn't have yet
sums='find . -type f -exec sha1sum {} + | LC_ALL=C sort'; ssh "$HOST" "cd ~/tidepeak/site && $sums" > dist.there; (cd dist && eval "$sums" | LC_ALL=C comm -23 - ../dist.there | cut -c43- | tar -cz -T -) | ssh "$HOST" 'tar -xz -C ~/tidepeak/site'; rm dist.there
tar -cz server src package.json package-lock.json | ssh "$HOST" 'tar -xz -C ~/tidepeak/app'
tar -cz -C deploy compose.yaml Caddyfile | ssh "$HOST" 'tar -xz -C ~/tidepeak'
ssh "$HOST" 'cd ~/tidepeak && docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD/app:/app" -w /app node:22-slim npm ci --omit=dev --ignore-scripts --silent && docker compose up -d && docker compose restart'
