#!/usr/bin/env python3
"""Misura una cartella (servita in locale) o un indirizzo e, con --limiti, esce 1 se un limite è superato.

Playwright Python viene dall'ambiente di Ergon:
  uv run -q --project ~/repos/ergon/strumenti python scripts/misura.py <cartella|URL> [--limiti anteprima|sito]
I frame al secondo non si misurano qui (niente GPU): li dà `?misura=1` sul telefono.
Codici d'uscita: 0 ok, 1 limite superato, 2 errore dello strumento, 75 memoria insufficiente (rinvio).
"""

import argparse
import gzip
import http.server
import json
import re
import subprocess
import sys
import tempfile
import threading
from datetime import datetime, timedelta, timezone
from functools import partial
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import urlopen

REPO = Path(__file__).resolve().parent.parent
BROWSER = "/snap/bin/chromium"
MIN_MEM_KB = 4 * 1024 * 1024
# Valori di handoff/vetrina/ANTEPRIME.md; «sito» aggiunge solo i punteggi Lighthouse.
# Decisione P-02 (2026-12-15): la soglia di performance non vale per le pagine con la scena (<skene-scena>),
# che su questo server girano col renderer software; si misurano su GPU vera al cancello S4.
LIMITI = {
    "anteprima": dict(peso_telefono=1.5e6, peso_desktop=3e6, js_kb=150, lcp_ms=2500),
    "sito": dict(peso_telefono=1.5e6, peso_desktop=3e6, js_kb=150, lcp_ms=2500, perf=0.9, a11y=0.95),
}
SCENA_RE = r"scen|three|webgl|gl[-_.]|canvas|particell|particle"
TESTUALI = ("javascript", "ecmascript", "css", "html", "json", "svg", "xml", "text/")
VISTE = {
    "telefono": dict(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True),
    "desktop": dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1),
}


def memoria_kb():
    for riga in Path("/proc/meminfo").read_text().splitlines():
        if riga.startswith("MemAvailable:"):
            return int(riga.split()[1])
    return 0


def serve(cartella):
    class Gestore(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a, **k):
            pass

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Gestore, directory=str(cartella)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}/"


def lighthouse(url, tmp):
    """Profilo mobile di Lighthouse (quello fissato nel repo). Ritorna dict o {'errore': ...}."""
    out = Path(tmp) / "lh.json"
    cmd = ["pnpm", "exec", "lighthouse", url, f"--chrome-path={BROWSER}", "--chrome-flags=--headless=new --no-sandbox",
           "--form-factor=mobile", "--only-categories=performance,accessibility", "--output=json",
           f"--output-path={out}", "--quiet"]
    try:
        subprocess.run(cmd, cwd=REPO, check=True, timeout=240, capture_output=True, text=True)
        j = json.loads(out.read_text())
    except Exception as e:  # noqa: BLE001
        return {"errore": f"lighthouse non eseguito: {str(e)[-200:]}"}
    a = j["audits"]
    nodo = ""
    try:
        nodo = a["largest-contentful-paint-element"]["details"]["items"][0]["items"][0]["node"]["snippet"]
    except (KeyError, IndexError):
        pass
    return dict(lcp_ms=a["largest-contentful-paint"]["numericValue"], lcp_nodo=nodo[:120],
                perf=j["categories"]["performance"]["score"], a11y=j["categories"]["accessibility"]["score"],
                versione=j.get("lighthouseVersion"))


def dimensione(risposta):
    """Byte trasferiti. Un server locale non comprime: il testo si stima con gzip, come in produzione."""
    try:
        s = risposta.request.sizes()
        trasferiti = s["responseBodySize"] + s["responseHeadersSize"]
        h = risposta.headers
        tipo = h.get("content-type", "")
        if "content-encoding" not in h and any(t in tipo for t in TESTUALI):
            return len(gzip.compress(risposta.body())) + s["responseHeadersSize"]
        return trasferiti
    except Exception:  # noqa: BLE001
        return 0


def carica(browser, url, vista, **opz):
    ctx = browser.new_context(**VISTE[vista], **opz)
    pagina = ctx.new_page()
    reg = dict(risposte=[], errori=[], richieste=set())
    pagina.on("response", lambda r: reg["risposte"].append(r))
    pagina.on("request", lambda r: reg["richieste"].add(urlparse(r.url).netloc) if r.url.startswith("http") else None)
    pagina.on("console", lambda m: reg["errori"].append(m.text[:160]) if m.type == "error" else None)
    pagina.on("pageerror", lambda e: reg["errori"].append(str(e)[:160]))
    pagina.on("requestfailed", lambda r: reg["errori"].append(f"richiesta fallita: {r.url[:100]}"))
    pagina.goto(url, wait_until="load", timeout=30000)
    pagina.wait_for_timeout(2000)  # nessun gesto: solo ciò che parte da solo
    return ctx, pagina, reg


def parole(pagina):
    return len(pagina.evaluate("document.body ? document.body.innerText : ''").split())


def contenuto(pagina, riferimento):
    p = parole(pagina)
    h1 = pagina.locator("h1").count()
    link = pagina.locator("a[href]").count()
    ok = h1 >= 1 and link >= 1 and p >= 0.8 * riferimento and p > 0
    return dict(ok=ok, parole=p, riferimento=riferimento, h1=h1, link=link)


def tastiera(pagina):
    sel = "a[href], button, input, select, textarea, summary, [tabindex]"
    attesi = pagina.evaluate("""s => [...document.querySelectorAll(s)].filter(e => {
        const r = e.getBoundingClientRect(), st = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && st.visibility !== 'hidden' && !e.disabled && (e.tabIndex >= 0 || e.matches('a[href], button, input, select, textarea'));
      }).map(e => e.outerHTML.slice(0, 80))""", sel)
    raggiunti, trappola = set(), False
    for _ in range(len(attesi) + 5):
        pagina.keyboard.press("Tab")
        el = pagina.evaluate("document.activeElement && document.activeElement !== document.body ? document.activeElement.outerHTML.slice(0, 80) : null")
        if el is None:
            break  # il fuoco è uscito dalla pagina: ciclo chiuso
        raggiunti.add(el)
    else:
        trappola = len(raggiunti) < len(attesi)
    mancanti = [a for a in attesi if a not in raggiunti]
    audio = pagina.evaluate("[...document.querySelectorAll('audio,video')].filter(m => m.autoplay && !m.muted).length")
    return dict(ok=not mancanti and not trappola and audio == 0, attesi=len(attesi), raggiunti=len(raggiunti),
                mancanti=mancanti[:5], trappola=trappola, audio_automatico=audio)


# --stati: la pagina dei dati vivi su ogni risposta possibile dell'API (le demo di packages/vivo, gli errori).
# Le demo si spostano nel tempo perché «fresca» abbia 15 minuti; «vecchia» resta di due giorni più vecchia.
DEMO = REPO / "packages/vivo/demo"
CASI_STATI = [
    ("fresca", "fresca.json", "vivo"), ("incidente-chiuso", "incidente-chiuso.json", "vivo"),
    ("parziale", "parziale.json", "vivo"), ("vecchia", "vecchia.json", "vivo"),
    ("sconosciuta", "sconosciuta.json", "sconosciuto"), ("404", 404, None), ("503", 503, None),
    ("500", 500, "errore"), ("schema-rotto", '{"stato":{"v":9}}', "errore"),
]
SCATOLA = "[data-vivo-contenitore]"


def demo_spostata(nome, ora):
    dati = json.loads((DEMO / nome).read_text())
    base = datetime.fromisoformat(json.loads((DEMO / "fresca.json").read_text())["stato"]["generato_il"])
    sposta = ora - base - timedelta(minutes=15)
    for k in ("stato", "lento"):
        t = datetime.fromisoformat(dati[k]["generato_il"]) + sposta
        dati[k]["generato_il"] = t.strftime("%Y-%m-%dT%H:%M:00Z")
    return json.dumps(dati)


def misura_stati(url, out):
    """Ritorna (risultati, violazioni) della pagina dei dati vivi su ogni caso di CASI_STATI e senza JavaScript."""
    from playwright.sync_api import sync_playwright

    ris, viol = {}, []
    ora = datetime.now(timezone.utc)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=BROWSER, headless=True, args=["--no-sandbox"])
        try:
            ctx = browser.new_context(**VISTE["telefono"], java_script_enabled=False)
            pag = ctx.new_page()
            pag.goto(url, wait_until="load", timeout=30000)
            iniziale = pag.get_attribute(SCATOLA, "data-vivo-stato")
            con_ist = pag.locator(f"{SCATOLA} [data-vivo-istantanea]").count() > 0
            vista = pag.locator(f"{SCATOLA} .vivo-dinamico").is_visible() if con_ist else None
            # L'istantanea del build può essere tutta sconosciuta: allora ripiego ed errore mostrano quella vista, ed è giusto.
            ist_ignota = pag.locator(f"{SCATOLA} [data-vivo-istantanea] .vivo-sconosciuto").count() > 0
            ris["senza_js"] = dict(stato=iniziale, istantanea=con_ist, visibile=vista)
            if con_ist and (iniziale != "istantanea" or not vista):
                viol.append(f"stati: senza JavaScript l'istantanea del build non si vede (stato {iniziale})")
            pag.locator(SCATOLA).screenshot(path=str(out / "stati-senza-js.png"))
            ctx.close()
            ripiego = "istantanea" if con_ist else "statico"
            for nome, risposta, atteso in CASI_STATI:
                atteso = atteso or ripiego
                ctx = browser.new_context(**VISTE["telefono"])
                pag = ctx.new_page()
                errori, chiamate = [], []
                pag.on("console", lambda m: errori.append(m.text[:120]) if m.type == "error"
                       and not m.text.startswith("Failed to load resource") else None)
                pag.on("pageerror", lambda e: errori.append(str(e)[:120]))

                def rispondi(risposta, chiamate, route):
                    chiamate.append(1)
                    if isinstance(risposta, int):
                        route.fulfill(status=risposta, body="")
                    else:
                        corpo = demo_spostata(risposta, ora) if risposta.endswith(".json") else risposta
                        route.fulfill(status=200, content_type="application/json", body=corpo)

                pag.route("**/api/v1/vivo.json", partial(rispondi, risposta, chiamate))
                pag.goto(url, wait_until="load", timeout=30000)
                pag.locator(SCATOLA).scroll_into_view_if_needed()
                pag.wait_for_function(
                    f"(() => {{ const b = document.querySelector('{SCATOLA}');"
                    " return b.dataset.vivoStato !== 'caricamento' && !b.hasAttribute('aria-busy'); })()",
                    timeout=10000)
                pag.wait_for_timeout(300)
                box = pag.locator(SCATOLA)
                stato = box.get_attribute("data-vivo-stato")
                testo = box.inner_text()
                eta = [t.inner_text() for t in box.locator("time[data-eta]").all() if t.is_visible()]
                r = dict(stato=stato, chiamate=len(chiamate), eta=eta[:2],
                         vecchio=box.get_attribute("data-vivo-vecchio") is not None, errori=errori[:3])
                ris[nome] = r
                ignoto_visto = pag_vista(box, ".vivo-sconosciuto")
                gruppi_visti = pag_vista(box, ".vivo-gruppo")
                box.screenshot(path=str(out / f"stati-{nome}.png"))
                ctx.close()
                if not chiamate:
                    viol.append(f"stati {nome}: l'API non è stata chiamata")
                if stato != atteso:
                    viol.append(f"stati {nome}: data-vivo-stato={stato}, atteso {atteso}")
                if re.search(r"\bNaN\b|\bundefined\b|\bnull\b", testo):
                    viol.append(f"stati {nome}: testo con NaN/undefined/null")
                if stato in ("vivo", "sconosciuto", "istantanea") and not any(re.search(r"\bfa$|\bago$", e) for e in eta):
                    viol.append(f"stati {nome}: nessuna età visibile ({eta})")
                if r["vecchio"] != (nome == "vecchia"):
                    viol.append(f"stati {nome}: segno di dato vecchio {'presente' if r['vecchio'] else 'assente'}")
                if stato == "sconosciuto" and gruppi_visti:
                    viol.append(f"stati {nome}: vista «sconosciuto» con i gruppi vuoti ancora visibili")
                if (stato == "sconosciuto" or (stato in ("istantanea", "errore") and ist_ignota)) != ignoto_visto:
                    viol.append(f"stati {nome}: vista «sconosciuto» {'assente' if not ignoto_visto else 'fuori posto'}")
                if errori:
                    viol.append(f"stati {nome}: errori in console {errori[:2]}")
        finally:
            browser.close()
    ris["misurato_il"] = ora.isoformat(timespec="seconds")
    return ris, viol


def pag_vista(box, sel):
    return box.locator(sel).count() > 0 and box.locator(sel).first.is_visible()


def misura(url, args, out):
    """Ritorna (risultati, violazioni)."""
    from playwright.sync_api import sync_playwright

    if args.stati:
        return misura_stati(url, out)

    limiti = LIMITI.get(args.limiti) if args.limiti else None
    with urlopen(url) as r:
        con_scena = b"<skene-scena" in r.read()
    sel = [args.senza_js, args.moto_ridotto, args.tastiera]
    tutto = not any(sel)
    ris, viol = {}, []

    def viola(msg):
        viol.append(msg)

    with tempfile.TemporaryDirectory() as tmp:
        if not args.no_lighthouse:
            ris["lighthouse"] = lh = lighthouse(url, tmp)  # prima di Playwright: un Chromium per volta
            if limiti and "errore" not in lh and lh["lcp_ms"] > limiti["lcp_ms"]:
                # la macchina è condivisa: un valore fuori limite si conferma una volta, vale il migliore
                seconda = lighthouse(url, tmp)
                if "errore" not in seconda and seconda["lcp_ms"] < lh["lcp_ms"]:
                    ris["lighthouse"] = lh = seconda
            if "errore" in lh:
                viola(lh["errore"])
            elif limiti:
                if lh["lcp_ms"] > limiti["lcp_ms"]:
                    viola(f"LCP {lh['lcp_ms']:.0f} ms > {limiti['lcp_ms']} ms")
                if lh["lcp_nodo"].lower().startswith("<canvas"):
                    viola("l'elemento LCP è il canvas")
                for k, nome in (("perf", "performance"), ("a11y", "accessibilità")):
                    if k == "perf" and con_scena:
                        lh["perf_limite"] = "non applicato: pagina con la scena (P-02, si misura su GPU vera in S4)"
                        continue
                    if k in limiti and lh[k] < limiti[k]:
                        viola(f"Lighthouse {nome} {lh[k]:.2f} < {limiti[k]}")
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=BROWSER, headless=True, args=["--no-sandbox"])
        try:
            host = urlparse(url).netloc
            rif = {}
            for vista in VISTE:
                ctx, pag, reg = carica(browser, url, vista)
                rif[vista] = parole(pag)
                js = sum(dimensione(r) for r in reg["risposte"] if "javascript" in r.headers.get("content-type", "")
                         and not re.search(SCENA_RE, r.url, re.I))
                peso = sum(dimensione(r) for r in reg["risposte"])
                altri = sorted(h for h in reg["richieste"] if h != host)
                ris[vista] = dict(peso_byte=peso, js_fuori_scena_byte=js, host_terzi=altri, errori_console=reg["errori"][:5])
                pag.screenshot(path=str(out / f"{vista}.png"))
                if vista == "telefono" and (tutto or args.tastiera):
                    ris["tastiera"] = t = tastiera(pag)
                    if not t["ok"]:
                        viola(f"tastiera: {len(t['mancanti'])} elementi non raggiunti, trappola={t['trappola']}, audio={t['audio_automatico']}")
                ctx.close()
                if limiti:
                    tetto = limiti["peso_telefono" if vista == "telefono" else "peso_desktop"]
                    if peso > tetto:
                        viola(f"{vista}: peso {peso/1e6:.2f} MB > {tetto/1e6:.1f} MB")
                    if js > limiti["js_kb"] * 1024:
                        viola(f"{vista}: JavaScript fuori scena {js/1024:.0f} KB > {limiti['js_kb']} KB")
                    if altri:
                        viola(f"{vista}: richieste ad altri host {altri}")
                    if reg["errori"]:
                        viola(f"{vista}: {len(reg['errori'])} errori in console")
            if tutto or args.senza_js:
                ctx, pag, _ = carica(browser, url, "telefono", java_script_enabled=False)
                ris["senza_js"] = c = contenuto(pag, rif["telefono"])
                ctx.close()
                if not c["ok"]:
                    viola(f"senza JavaScript il contenuto manca ({c['parole']}/{c['riferimento']} parole, h1={c['h1']}, link={c['link']})")
            if tutto or args.moto_ridotto:
                ctx, pag, _ = carica(browser, url, "telefono", reduced_motion="reduce")
                ris["moto_ridotto"] = c = contenuto(pag, rif["telefono"])
                ctx.close()
                if not c["ok"]:
                    viola(f"con moto ridotto il contenuto manca ({c['parole']}/{c['riferimento']} parole)")
        finally:
            browser.close()
    ris["misurato_il"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    return ris, viol


def esegui(bersaglio, args, out):
    """Serve la cartella se serve, misura, stampa. Ritorna il numero di violazioni (solo se --limiti)."""
    server = None
    if re.match(r"https?://", bersaglio):
        url = bersaglio
    else:
        cartella = Path(bersaglio).expanduser().resolve()
        if (cartella / "dist").is_dir():
            cartella = cartella / "dist"
        if not (cartella / "index.html").is_file():
            raise SystemExit(f"errore: {cartella}/index.html non esiste (costruisci prima il sito)")
        server, url = serve(cartella)
        if args.pagina or args.stati:
            url += (args.pagina or "/it/infrastruttura/").lstrip("/")
    out.mkdir(parents=True, exist_ok=True)
    try:
        ris, viol = misura(url, args, out)
    finally:
        if server:
            server.shutdown()
    ris.update(fonte=bersaglio, esito="errore" if any("lighthouse non eseguito" in v for v in viol) else "ok")
    if args.stati and not args.json:
        print(f"== stati dei dati vivi: {url}  (schermate: {out})")
        for k, v in ris.items():
            print(f"  {k}: {v}")
        for v in viol:
            print(f"  ✗ {v}")
        print("  " + ("stati come attesi" if not viol else f"{len(viol)} stati fuori attesa"))
    elif args.json:
        print(json.dumps(dict(ris, violazioni=viol), indent=1, ensure_ascii=False, default=list))
    else:
        riepilogo(bersaglio, ris, viol, out)
    return viol if args.limiti else []


def riepilogo(nome, r, viol, out):
    print(f"== {nome}  (schermate: {out})")
    lh = r.get("lighthouse")
    if lh and "errore" not in lh:
        print(f"  Lighthouse mobile: LCP {lh['lcp_ms']:.0f} ms ({lh['lcp_nodo'][:40]}), performance {lh['perf']:.2f}, accessibilità {lh['a11y']:.2f}")
        if lh.get('perf_limite'):
            print(f"  performance: {lh['perf_limite']}")
    for v in VISTE:
        m = r[v]
        print(f"  {v}: {m['peso_byte']/1e6:.2f} MB, JS fuori scena {m['js_fuori_scena_byte']/1024:.0f} KB, "
              f"host terzi {m['host_terzi'] or 'nessuno'}, errori {len(m['errori_console'])}")
    for k in ("senza_js", "moto_ridotto", "tastiera"):
        if k in r:
            print(f"  {k}: {'ok' if r[k]['ok'] else 'NO'}  {json.dumps({a: b for a, b in r[k].items() if a != 'ok'}, ensure_ascii=False)[:150]}")
    for v in viol:
        print(f"  ✗ {v}")
    print("  " + ("limiti rispettati" if not viol else f"{len(viol)} limiti superati"))


BUONA = """<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prova buona</title><link rel="icon" href="data:,"><style>body{font:18px system-ui;margin:2rem}</style></head><body>
<main><h1>Una pagina di prova</h1><p>Testo presente senza scena, con abbastanza parole per fare una misura sensata del contenuto.</p>
<p><a href="#a">Primo</a> <a href="#b">Secondo</a> <button type="button">Un pulsante</button></p></main>
<canvas id="c" width="64" height="64" aria-hidden="true"></canvas><script src="scena.js"></script></body></html>"""
CATTIVA = """<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Prova cattiva</title><link rel="icon" href="data:,"></head><body><div id="r"></div><script src="app.js"></script></body></html>"""
APP_CATTIVO = """document.getElementById('r').innerHTML =
 '<h1>Solo con JavaScript</h1><p>Contenuto che senza script non esiste affatto.</p><a href="#x">uno</a>' +
 '<button tabindex="-1">irraggiungibile</button><img src="grande.png" width="390" height="600" alt="">';
console.error('errore di prova');
fetch('http://terzo.example.invalid/x').catch(() => {});"""


def png_casuale(n):
    """PNG n x n di rumore: incomprimibile, pesa circa 3 n^2 byte."""
    import os, struct, zlib

    def blocco(tipo, dati):
        return struct.pack(">I", len(dati)) + tipo + dati + struct.pack(">I", zlib.crc32(tipo + dati))

    righe = b"".join(b"\0" + os.urandom(3 * n) for _ in range(n))
    return (b"\x89PNG\r\n\x1a\n" + blocco(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0))
            + blocco(b"IDAT", zlib.compress(righe, 1)) + blocco(b"IEND", b""))


def autoprova(args):
    with tempfile.TemporaryDirectory() as t:
        t = Path(t)
        (t / "buona").mkdir()
        (t / "buona/index.html").write_text(BUONA)
        (t / "buona/scena.js").write_text("const c=document.getElementById('c').getContext('2d');c.fillRect(0,0,64,64);")
        (t / "cattiva").mkdir()
        (t / "cattiva/index.html").write_text(CATTIVA)
        (t / "cattiva/app.js").write_text(APP_CATTIVO)
        (t / "cattiva/grande.png").write_bytes(png_casuale(900))
        args.limiti, args.json = "anteprima", False
        args.moto_ridotto = args.senza_js = args.tastiera = False
        buona = esegui(str(t / "buona"), args, t / "o-buona")
        cattiva = esegui(str(t / "cattiva"), args, t / "o-cattiva")
    attese = ["peso", "host", "errori in console", "senza JavaScript", "tastiera", "LCP"]
    mancano = [a for a in attese if not any(a in v for v in cattiva)]
    if buona:
        print(f"AUTOPROVA FALLITA: il caso buono ha violazioni: {buona}")
        return 1
    if mancano:
        print(f"AUTOPROVA FALLITA: il caso cattivo non ha segnalato: {mancano}")
        return 1
    print(f"autoprova ok: buono senza violazioni, cattivo con {len(cattiva)} (tutte le famiglie attese)")
    return 0


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("bersaglio", nargs="?", help="cartella (o sua dist/) da servire in locale, oppure URL")
    ap.add_argument("--limiti", choices=sorted(LIMITI), help="applica i valori e esce 1 se uno è superato")
    ap.add_argument("--pagina", help="percorso da misurare dentro la cartella servita (es. /en/cv/)")
    ap.add_argument("--senza-js", action="store_true", help="solo il controllo del contenuto con JavaScript spento")
    ap.add_argument("--moto-ridotto", action="store_true", help="solo il controllo con prefers-reduced-motion")
    ap.add_argument("--tastiera", action="store_true", help="solo il percorso da tastiera")
    ap.add_argument("--stati", action="store_true",
                    help="solo i dati vivi: la pagina (predefinita /it/infrastruttura/) su ogni risposta dell'API")
    ap.add_argument("--no-lighthouse", action="store_true", help="salta Lighthouse (LCP e punteggi)")
    ap.add_argument("--out", help="cartella delle schermate (predefinita: una temporanea in /tmp)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--autoprova", action="store_true", help="prova lo strumento su due pagine locali, buona e cattiva")
    args = ap.parse_args()
    if not args.bersaglio and not args.autoprova:
        ap.error("serve una cartella, un URL o --autoprova")
    if memoria_kb() < MIN_MEM_KB:
        print(f"rinvio: memoria disponibile {memoria_kb()//1024} MB < 4096 MB", file=sys.stderr)
        return 75
    try:
        if args.autoprova:
            return autoprova(args)
        out = Path(args.out) if args.out else Path(tempfile.mkdtemp(prefix="misura-"))
        return 1 if esegui(args.bersaglio, args, out) else 0
    except SystemExit:
        raise
    except Exception as e:  # noqa: BLE001
        print(f"errore dello strumento: {e}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
