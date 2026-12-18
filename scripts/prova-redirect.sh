#!/usr/bin/env bash
# Prova dei vecchi indirizzi (P-03): ogni riga di apps/vetrina/public/_redirects dà 301 verso la destinazione scritta;
# una destinazione interna dà 200. Le destinazioni esterne (servizi.metisnet.dev, P-04) si segnalano «non verificate».
# Uso: scripts/prova-redirect.sh --locale        (build già fatta; avvia wrangler dev su dist)
#      scripts/prova-redirect.sh https://bonini.metisnet.dev
set -euo pipefail
cd "$(dirname "$0")/.."
RED=apps/vetrina/public/_redirects
pid=""
case "${1:-}" in
  --locale)
    [ -f apps/vetrina/dist/_redirects ] || { echo "manca apps/vetrina/dist: pnpm -r build" >&2; exit 2; }
    porta=$(python3 -c "import socket;s=socket.socket();s.bind(('127.0.0.1',0));print(s.getsockname()[1])")
    conf=$(mktemp --suffix=.toml); log=$(mktemp); trap '[ -z "$pid" ] || kill "$pid" 2>/dev/null || true; rm -f "$log" "$conf"' EXIT
    # solo gli asset statici (come la produzione per queste rotte), senza il Worker dei dati vivi né il KV segnaposto
    printf 'name = "prova-redirect"\ncompatibility_date = "2026-08-01"\n[assets]\ndirectory = "%s/apps/vetrina/dist"\n' "$PWD" >"$conf"
    pnpm exec wrangler dev --local --config "$conf" --port "$porta" >"$log" 2>&1 &
    pid=$!
    for _ in $(seq 60); do curl -fs -o /dev/null "http://localhost:$porta/robots.txt" && break; sleep 1; done
    base="http://localhost:$porta" ;;
  http*) base="${1%/}" ;;
  *) echo "uso: $0 --locale | <indirizzo base>" >&2; exit 2 ;;
esac

rosso=0
codice() { curl -s -o /dev/null -w '%{http_code}' "$1"; }
ko() { echo "KO  $*"; rosso=1; }

# Un'anteprima non indicizzata (X-Robots-Tag noindex) non pubblica le sitemap: si pretendono solo sul sito vivo.
pagine="/ /en/ /it/ /robots.txt"
curl -sI "$base/" | grep -qi '^x-robots-tag:.*noindex' || pagine="$pagine /sitemap.xml /sitemap-index.xml"
for p in $pagine; do
  c=$(codice "$base$p"); [ "$c" = 200 ] && echo "ok  $p 200" || ko "$p atteso 200, dato $c"
done

while read -r da a cod; do
  case "$da" in ''|'#'*) continue ;; esac
  out=$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$base$da")
  c=${out%% *}; loc=${out#* }
  [ "$c" = "$cod" ] || { ko "$da atteso $cod, dato $c"; continue; }
  [ "$loc" = "$a" ] || { ko "$da va a '$loc', atteso '$a'"; continue; }
  case "$a" in
    /*) c2=$(codice "$base$a"); [ "$c2" = 200 ] && echo "ok  $da → $a (301, destinazione 200)" || ko "$a atteso 200, dato $c2" ;;
    *) echo "ok  $da → $a (301; destinazione esterna non verificata)" ;;
  esac
done < "$RED"
[ "$rosso" = 0 ] && echo "prova-redirect ok" || { echo "prova-redirect: rosso" >&2; exit 1; }
