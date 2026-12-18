#!/usr/bin/env bash
# Prova del modulo di contatto contro `wrangler dev` (Worker di ergon/siti/modulo, MODO=demo): il contratto che usa
# apps/servizi (POST JSON su /invia con Origin del sito). Esce 1 al primo scarto.
set -euo pipefail
mod=~/repos/ergon/siti/modulo
[ -d "$mod" ] || { echo "manca $mod" >&2; exit 2; }
porta=$(python3 -c "import socket;s=socket.socket();s.bind(('127.0.0.1',0));print(s.getsockname()[1])")
log=$(mktemp); pid=""
trap '[ -z "$pid" ] || kill "$pid" 2>/dev/null || true; rm -f "$log"' EXIT
(cd "$mod" && pnpm exec wrangler dev --local --port "$porta" --var MODO:demo --var ORIGINI_AMMESSE:https://servizi.metisnet.dev) >"$log" 2>&1 &
pid=$!
for _ in $(seq 60); do curl -s -o /dev/null "http://localhost:$porta/" && break; sleep 1; done
o="Origin: https://servizi.metisnet.dev"
post() { curl -s -w ' %{http_code}' -H "$o" -H 'content-type: application/json' -H 'accept: application/json' -d "$1" "http://localhost:$porta/"; }
r=$(post '{"nome":"Prova","email":"a@b.it","messaggio":"ciao"}')
case "$r" in *'"ok":true'*' 200') echo "ok  invio valido → 200";; *) echo "KO invio valido: $r" >&2; exit 1;; esac
r=$(post '{"nome":"","email":"x","messaggio":""}')
case "$r" in *'"campi"'*' 400') echo "ok  campi non validi → 400 con campi[]";; *) echo "KO campi non validi: $r" >&2; exit 1;; esac
r=$(curl -s -o /dev/null -w '%{http_code}' -H "Origin: https://altro.example" -H 'content-type: application/json' -d '{"nome":"P","email":"a@b.it","messaggio":"x"}' "http://localhost:$porta/")
[ "$r" = 403 ] && echo "ok  origine non ammessa → 403" || { echo "KO origine estranea: $r" >&2; exit 1; }
echo "prova-modulo ok"
