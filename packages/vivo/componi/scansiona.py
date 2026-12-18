"""Scanner dei modelli vietati di build-kit su un testo da stdin; stampa solo il numero di occorrenze.

Uso: python3 -I scansiona.py <build-kit/public-sync> <file dei modelli extra> < testo
"""
import sys

sys.path.insert(0, sys.argv[1])
import sync  # noqa: E402

sync.EXTRA_PATTERNS = [sys.argv[2]]
trovati = []
sync.scan_text("istantanea", sys.stdin.read(), sync.load_patterns(), [], trovati)
print(len(trovati))
