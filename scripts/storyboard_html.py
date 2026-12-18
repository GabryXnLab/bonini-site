#!/usr/bin/env python3
"""Genera storyboard/index.html (pagina di lavoro, noindex) dallo storyboard.json e dall'animatic.

Uso: storyboard_html.py <radice-sito> <cartella-build>
"""
import html
import json
import shutil
import sys
from pathlib import Path


def e(t):
    return html.escape(str(t), quote=False)


def tappa(t, build, radice):
    src = radice / t["fotogramma"]
    nome = t["id"] + ".png"
    (build / "storyboard").mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, build / "storyboard" / nome)
    a, b = t["scroll"]
    criteri = "".join("<li>%s</li>" % e(c if isinstance(c, str) else c.get("testo", c.get("id", c))) for c in t.get("criteri", []))
    return (f'<section><h2>{e(t["id"])} <small>scroll {a:.2f}–{b:.2f}</small></h2>'
            f'<a href="{nome}"><img src="{nome}" alt="{e(t["id"])}"></a>'
            f'<p>{e(t["idea"])}</p><p><strong>Luce.</strong> {e(t["luce"])}</p>'
            f'<ul>{criteri}</ul></section>')


def main():
    radice, build = Path(sys.argv[1]), Path(sys.argv[2])
    sb = json.loads((radice / "storia/storyboard.json").read_text())
    corpo = "\n".join(tappa(t, build, radice) for t in sb["tappe"])
    anim = radice / "storia/animatic.webm"
    video = ""
    if anim.exists():
        shutil.copy2(anim, build / "storyboard" / anim.name)
        video = '<video controls preload="none" playsinline src="animatic.webm"></video>'
    (build / "storyboard" / "index.html").write_text(f"""<!doctype html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Storyboard marino (S2)</title>
<style>body{{font:16px/1.5 system-ui,sans-serif;max-width:60rem;margin:0 auto;padding:1rem}}img,video{{max-width:100%}}
h2{{border-top:2px solid #999;padding-top:1rem}}small{{color:#666;font-weight:400}}</style></head><body>
<h1>Storyboard marino (S2)</h1>
<p>Pagina di lavoro, non il sito: cinque tappe, fotogrammi di riferimento approvati e animatic.</p>
{video}{corpo}</body></html>
""")


if __name__ == "__main__":
    main()
