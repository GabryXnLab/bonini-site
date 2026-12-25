import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { avviaCaricamento } from "skene-elements/caricamento";
import { accesi, collegaCaricamento } from "../src/components/caricamento.mjs";
import { PROSPETTIVA, anelli } from "../src/illustrazioni/sifonoforo.mjs";

// Il disegno del sito dentro <skene-caricamento> vero (stati e blocco provati anche in skene-elements), con gli attributi scritti
// in Caricamento.astro. Contratto col runtime: skene-carico {quota, fase} poi skene-pronta. DOM minimo e tempo a mano.
const dist = new URL("../dist/", import.meta.url);
const astro = readFileSync(new URL("../src/components/Caricamento.astro", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles/caricamento.css", import.meta.url), "utf8");

class Nodo extends EventTarget {
  attr = {}; figli = {}; hidden = false; inert = false; textContent = ""; tolto = false;
  get firstElementChild() { return Object.values(this.figli)[0] ?? null; }
  getAttribute(k) { return this.attr[k] ?? null; }
  style = { v: {}, overflow: "", setProperty: (k, v) => { this.style.v[k] = v; } };
  constructor(figli = {}) { super(); this.figli = figli; }
  get dataset() { return Object.fromEntries(Object.entries(this.attr).filter(([k]) => k.startsWith("data-")).map(([k, v]) => [k.slice(5), v])); }
  setAttribute(k, v) { this.attr[k] = v; for (const o of Nodo.osservatori) if (o.nodi.includes(this)) o.f(); }
  removeAttribute(k) { delete this.attr[k]; }
  hasAttribute(k) { return k in this.attr; }
  toggleAttribute(k, si) { if (si) this.attr[k] = ""; else delete this.attr[k]; }
  querySelector(s) { return this.figli[s] ?? null; }
  querySelectorAll(s) { return this.figli[s] ?? []; }
  remove() { this.tolto = true; }
  static osservatori = [];
}

function monta({ opacita = 1, ridotto = false, livello, cerca = "", visita = {} } = {}) {
  Nodo.osservatori = [];
  const testo = new Nodo(), barra = new Nodo(), racconto = new Nodo(), html = new Nodo();
  const luci = Array.from({ length: 40 }, () => new Nodo());
  const ui = new Nodo({ "[role=status]": testo, ".anello": luci, ".scintille i": [new Nodo()], "[data-skene-affiora]": new Nodo() });
  for (const [, k, v] of astro.match(/<skene-caricamento ([^>]*)>/)[1].matchAll(/([\w-]+)="([^"]*)"/g)) ui.attr[k] = v;
  ui.attr.fasi = JSON.stringify({ scarico: "S", costruisco: "C", taro: "T", pronta: "P" });
  const scena = new Nodo({ "progress[data-skene-progresso]": barra, ".racconto": racconto });
  ui.parentElement = scena;
  if (livello) scena.attr["data-livello"] = livello;
  const attese = [];
  const win = Object.assign(new EventTarget(), {
    CustomEvent, matchMedia: () => ({ matches: ridotto }), location: { search: cerca }, innerWidth: 1000, innerHeight: 800,
    getComputedStyle: () => ({ opacity: String(opacita) }),
    sessionStorage: { getItem: (k) => visita[k] ?? null, setItem: (k, v) => { visita[k] = v; } },
    setTimeout: (f, ms) => attese.push({ f, ms }), clearTimeout: (i) => { if (attese[i - 1]) attese[i - 1].f = () => {}; },
    MutationObserver: class { nodi = []; constructor(f) { this.f = f; Nodo.osservatori.push(this); } observe(n) { this.nodi.push(n); } disconnect() { this.nodi = []; } },
  });
  const doc = win.document = { documentElement: html, querySelector: (s) => (s === "skene-caricamento" ? ui : null) };
  let esito;
  collegaCaricamento(doc, win, () => { esito = avviaCaricamento(ui, { finestra: win }); });
  return {
    esito, scena, ui, testo, barra, racconto, html, win, visita,
    accese: () => luci.filter((l) => l.hasAttribute("data-acceso")).length,
    carico: (quota, fase = "costruisco") => scena.dispatchEvent(Object.assign(new Event("skene-carico"), { detail: { quota, fase } })),
    pronta: () => scena.dispatchEvent(new Event("skene-pronta")),
    passa: (ms) => { for (const a of attese.splice(0).sort((x, y) => x.ms - y.ms)) if (a.ms <= ms) a.f(); else attese.push(a); },
    rotella: () => { const e = new Event("wheel", { cancelable: true }); win.dispatchEvent(e); return e.defaultPrevented; },
  };
}

test("la quota accende la colonia: mai zero, mai indietro, tutta solo alla fine", () => {
  assert.deepEqual([0, 0.5, 0.999, 1].map((q) => accesi(q, 40)), [1, 20, 39, 40]);
  const m = monta();
  assert.equal(m.accese(), 1);
  m.carico(0.5);
  assert.equal(m.accese(), 20);
  assert.equal(m.testo.textContent, "C");
  m.carico(0.3);
  assert.equal(m.accese(), 20, "una quota più bassa non spegne nulla");
  m.pronta();
  assert.equal(m.accese(), 40);
});

test("senza skene-carico vale <progress>; al primo evento il ripiego tace", () => {
  const m = monta();
  m.barra.value = 0.4; m.barra.setAttribute("value", "0.4");
  assert.equal(m.accese(), 16);
  m.carico(0.5);
  m.barra.value = 0.9; m.barra.setAttribute("value", "0.9");
  assert.equal(m.accese(), 20);
});

test("la pagina è ferma finché è chiusa, poi torna libera e la schermata esce dal DOM", () => {
  const m = monta();
  assert.ok((m.html.style.overflow === "hidden") && m.racconto.inert && m.rotella());
  m.scena.attr["data-pannello-aperto"] = "";
  assert.ok(!m.rotella(), "un pannello aperto si può scorrere");
  delete m.scena.attr["data-pannello-aperto"];
  m.pronta();
  assert.equal(m.scena.dataset.velo, "apre");
  m.pronta(); // una seconda volta non deve ricominciare
  m.passa(5000);
  assert.ok(!(m.html.style.overflow === "hidden") && !m.racconto.inert && !m.rotella());
  assert.ok(m.ui.tolto && !m.scena.hasAttribute("data-velo"));
});

test("errore o ripiego statico, anche a metà: sparisce subito e lo scorrimento torna", () => {
  const m = monta();
  m.carico(0.6);
  m.scena.setAttribute("data-livello", "medio");
  assert.ok(!m.ui.tolto);
  m.scena.setAttribute("data-livello", "statico");
  assert.ok(m.ui.tolto && !(m.html.style.overflow === "hidden") && !m.rotella());
});

test("moto ridotto, statico e banco: non compare e non ferma nulla", () => {
  for (const o of [{ ridotto: true }, { livello: "statico" }, { cerca: "?banco=1" }]) {
    const m = monta(o);
    assert.equal(m.esito, null);
    assert.ok(m.ui.hidden && !(m.html.style.overflow === "hidden") && !m.rotella(), JSON.stringify(o));
  }
});

test("oltre 20 s propone la vista rapida e può ancora aprirsi; se è svelta non lampeggia; chi torna non riparte da zero", () => {
  const lenta = monta();
  lenta.passa(20000);
  assert.equal(lenta.scena.dataset.velo, "lento");
  lenta.pronta();
  assert.equal(lenta.scena.dataset.velo, "apre");
  const svelta = monta({ opacita: 0.05 });
  svelta.pronta();
  assert.ok(svelta.ui.hasAttribute("data-breve"));
  const dopo = monta({ visita: svelta.visita });
  assert.ok(dopo.ui.hasAttribute("data-ritorno") && dopo.accese() > 20);
});

test("si muovono solo transform e opacity; prospettiva del disegno e degli stili uguali; colori nei token", () => {
  const kf = [...css.matchAll(/@keyframes [\w-]+ \{(.*)\}$/gm)].map((m) => m[1]);
  assert.ok(kf.length >= 6);
  for (const p of kf.flatMap((k) => [...k.matchAll(/[{;]\s*([a-z-]+)\s*:/g)].map((m) => m[1]))) assert.ok(["transform", "opacity", "visibility"].includes(p), p);
  for (const [, v] of css.matchAll(/transition: ([^;]+);/g)) for (const parte of v.split(/,(?![^(]*\))/)) assert.match(parte.trim(), /^(transform|opacity) /);
  assert.ok(css.includes(`perspective: ${PROSPETTIVA}em`));
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|https?:/i);
});

test("la spirale va sempre più a fondo e i suoi anelli stanno in fila", () => {
  const a = anelli();
  for (let i = 1; i < a.length; i++) assert.ok(+a[i].z < +a[i - 1].z, `anello ${i}`);
  assert.ok(a.every((e) => !/NaN/.test(JSON.stringify(e))));
});

test("in pagina: stato annunciato, vista rapida raggiungibile, disegno nascosto a chi legge, al più 14 KB gzip", () => {
  for (const [pagina, invito] of [["index.html", "Go straight to the sections"], ["it/index.html", "Vai subito alle sezioni"]]) {
    const html = readFileSync(new URL(pagina, dist), "utf8");
    const ui = html.slice(html.indexOf('<skene-caricamento class="caricamento-ui"'), html.indexOf('<div class="barra-superiore'));
    assert.match(ui, /role="status">[^<]+</);
    assert.ok(ui.includes(`<a href="#vista-rapida">${invito}</a>`), pagina);
    assert.match(ui, /<div class="sifonoforo" data-skene-affiora aria-hidden="true">/);
    assert.ok(gzipSync(ui).length < 14 * 1024, `${gzipSync(ui).length} B`);
  }
});
