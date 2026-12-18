#!/usr/bin/env bash
# Riempie il KV `vivo-anteprima` (Q8, 2026-12-15) con l'istantanea del compositore a secco: nessun token nuovo
# (Iris senza token = gruppi sconosciuti; GitHub dall'accesso locale). Token Cloudflare: ~/secrets/ergon/cloudflare.env.
# Lo usa la sessione prima della prova di V3-04 sull'anteprima.
#   scripts/riempi-vivo-anteprima.sh [--produzione]   --produzione: KV `vivo` di wrangler.toml (V5-02, prima del merge:
#   con il KV vuoto /api/v1/vivo.json risponde 503 e prova-produzione.sh fallisce), finché il timer di V3-03 non lo scrive.
set -euo pipefail
cd "$(dirname "$0")/.."
conf=wrangler.anteprima.toml
case "${1:-}" in --produzione) conf=wrangler.toml;; "") ;; *) echo "uso: $0 [--produzione]" >&2; exit 2;; esac
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
pnpm -s --filter vivo componi --a-secco > "$tmp/istantanea.json"
set -a
# shellcheck source=/dev/null
. ~/secrets/ergon/cloudflare.env
set +a
for k in stato lento; do
  node -e 'const f=require("fs");process.stdout.write(JSON.stringify(JSON.parse(f.readFileSync(process.argv[1],"utf8"))[process.argv[2]]))' \
    "$tmp/istantanea.json" "$k" > "$tmp/$k.json"
  packages/vivo/node_modules/.bin/wrangler kv key put "$k" --path "$tmp/$k.json" --binding VIVO \
    -c "$conf" --remote >/dev/null
  echo "riempi-vivo ($conf): $k scritta ($(wc -c < "$tmp/$k.json") byte)"
done
