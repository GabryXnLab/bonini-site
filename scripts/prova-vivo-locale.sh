#!/usr/bin/env bash
# Giro intero dei dati vivi in locale, senza token né rete verso Iris (decisione V3-00):
# compositore con le fonti simulate dei test → KV locale in una cartella temporanea → wrangler dev → prova-produzione --solo-api.
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d); pid=
fine() { [ -z "$pid" ] || kill "$pid" 2>/dev/null || true; rm -rf "$tmp"; }
trap fine EXIT
dati=packages/vivo/componi/test/dati
export VIVO_STATO_DIR="$tmp/stato" VIVO_KV_PERSIST="$tmp/kv"
node packages/vivo/componi/index.mjs --iris "$dati/iris.json" --github "$dati/github.json"
mkdir "$tmp/asset"; echo '<!doctype html>' > "$tmp/asset/index.html"
porta=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')
# Il wrangler.toml del sito con gli asset in una cartella vuota: dist/ può non esserci.
sed "s|^directory = .*|directory = \"$tmp/asset\"|; s|^main = \"|main = \"$PWD/|" wrangler.toml > "$tmp/wrangler.toml"
packages/vivo/node_modules/.bin/wrangler dev -c "$tmp/wrangler.toml" --port "$porta" --persist-to "$tmp/kv" \
  > "$tmp/dev.log" 2>&1 & pid=$!
for _ in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$porta/" && break; sleep 1; done
scripts/prova-produzione.sh --solo-api "http://127.0.0.1:$porta"
