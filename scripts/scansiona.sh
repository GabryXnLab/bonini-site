#!/usr/bin/env bash
# Scanner di build-kit con i modelli privati su una o più cartelle (come un push pubblico: repo git temporaneo).
# Uso: scripts/scansiona.sh <cartella>...   Esce 1 se segnala qualcosa, 2 se mancano scanner o modelli.
set -euo pipefail
kit=~/repos/build-kit
# sync.py legge i modelli privati solo da --extra-patterns: senza, lo scanner usa i soli modelli del kit.
export PUBLIC_SYNC_PATTERNS_FILE="${PUBLIC_SYNC_PATTERNS_FILE:-$HOME/secrets/public-sync-patterns}"
[ -s "$PUBLIC_SYNC_PATTERNS_FILE" ] || { echo "modelli privati dello scanner mancanti" >&2; exit 2; }
[ -f "$kit/public-sync/sync.py" ] || { echo "manca $kit/public-sync/sync.py" >&2; exit 2; }
[ "$#" -gt 0 ] || { echo "uso: scansiona.sh <cartella>..." >&2; exit 2; }
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
rosso=0
for d in "$@"; do
  [ -d "$d" ] || { echo "manca la cartella $d" >&2; exit 2; }
  rm -rf "$tmp/r"; mkdir "$tmp/r"; cp -r "$d/." "$tmp/r/"
  n=$(cd "$tmp/r" && git init -q && git add -A && git -c user.name=v -c user.email=v@v commit -qm s \
      && { python3 "$kit/public-sync/sync.py" scan --extra-patterns "$PUBLIC_SYNC_PATTERNS_FILE" HEAD 2>/dev/null || true; } | grep -cE '^\| `' || true)
  if [ "$n" != 0 ]; then echo "scanner: $n segnalazioni in $d" >&2; rosso=1; fi
done
[ "$rosso" = 0 ]
