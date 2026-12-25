import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AREE, collegaPannello, risolviArea } from "../src/components/pannello.mjs";

function creaEl(tag, id = "") {
  const attrs = new Map();
  if (id) attrs.set("id", id);
  const children = [];
  const listeners = new Map();
  const el = {
    tagName: tag.toUpperCase(),
    id,
    // come nel DOM vero, la proprietà hidden riflette l'attributo
    get hidden() { return attrs.has("hidden"); },
    set hidden(v) { if (v) attrs.set("hidden", ""); else attrs.delete("hidden"); },
    inert: false,
    isConnected: true,
    offsetParent: {},
    scrollTop: 0,
    focused: false,
    _children: children,
    append(...nodes) {
      for (const n of nodes) {
        n.parentNode = el;
        children.push(n);
      }
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
      if (k === "id") el.id = String(v);
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    hasAttribute(k) {
      return attrs.has(k);
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (list) listeners.set(type, list.filter((f) => f !== fn));
    },
    dispatchEvent(ev) {
      ev.target ??= el;
      ev.defaultPrevented = false;
      ev.preventDefault = () => { ev.defaultPrevented = true; };
      for (const fn of [...(listeners.get(ev.type) ?? [])]) fn(ev);
      return !ev.defaultPrevented;
    },
    focus() {
      el.focused = true;
      if (el._doc) el._doc.activeElement = el;
    },
    scrollIntoView() {},
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === el) return true;
        cur = cur.parentNode;
      }
      return false;
    },
    closest(sel) {
      let cur = el;
      while (cur) {
        if (matches(cur, sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelector(sel) {
      return el.querySelectorAll(sel)[0] ?? null;
    },
    querySelectorAll(sel) {
      const res = [];
      const walk = (node) => {
        for (const c of node._children ?? []) {
          if (matches(c, sel)) res.push(c);
          walk(c);
        }
      };
      walk(el);
      return res;
    },
  };
  return el;
}

function matches(el, sel) {
  return sel.split(",").some((part) => {
    const s = part.trim();
    if (!s) return false;
    if (s === "skene-scena") return el.tagName === "SKENE-SCENA";
    if (s.startsWith("[") && s.endsWith("]")) {
      const inner = s.slice(1, -1);
      const eq = inner.indexOf("=");
      if (eq !== -1) {
        const k = inner.slice(0, eq);
        const v = inner.slice(eq + 1).replace(/^"|"$/g, "");
        return el.getAttribute(k) === v;
      }
      return el.hasAttribute(inner);
    }
    if (s === "a[href]") return el.tagName === "A" && el.hasAttribute("href");
    if (s.startsWith("button:not(")) return el.tagName === "BUTTON" && !el.hasAttribute("disabled") && !el.hasAttribute("hidden");
    if (s === ".pannello-corpo") return el.getAttribute("class")?.includes("pannello-corpo");
    if (s === ".campo-esca") return el.getAttribute("class")?.includes("campo-esca");
    if (s.startsWith("a[href=\"#")) {
      const target = s.slice('a[href="'.length, -2);
      return el.tagName === "A" && el.getAttribute("href") === target;
    }
    if (s.startsWith("nav.vista-rapida a[href=\"#")) {
      const target = s.slice('nav.vista-rapida a[href="'.length, -2);
      return el.tagName === "A" && el.getAttribute("href") === target && el.closest("[data-nav-rapida]");
    }
    return false;
  });
}

function creaScena() {
  const listeners = new Map();
  const body = creaEl("body");
  const doc = {
    body,
    activeElement: body,
    _children: [body],
    querySelector: (s) => body.querySelector(s),
    querySelectorAll: (s) => body.querySelectorAll(s),
    getElementById: (id) => body.querySelectorAll(`[id="${id}"]`)[0] ?? null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type);
      if (list) listeners.set(type, list.filter((f) => f !== fn));
    },
    dispatchEvent(ev) {
      ev.preventDefault ??= () => { ev.defaultPrevented = true; };
      for (const fn of [...(listeners.get(ev.type) ?? [])]) fn(ev);
    },
  };

  const scena = creaEl("skene-scena");
  scena._doc = doc;
  const velo = creaEl("div");
  velo.setAttribute("data-velo-pannello", "");
  scena.append(velo);

  const nav = creaEl("nav");
  nav.setAttribute("data-nav-rapida", "");
  for (const area of AREE) {
    const a = creaEl("a");
    a._doc = doc;
    a.setAttribute("href", `#${area}`);
    nav.append(a);
  }
  scena.append(nav);

  for (const area of AREE) {
    const sec = creaEl("section", area);
    sec._doc = doc;
    const btn = creaEl("button");
    btn._doc = doc;
    btn.setAttribute("data-chiudi-pannello", "");
    btn.setAttribute("hidden", "");
    const corpo = creaEl("div");
    corpo.setAttribute("class", "pannello-corpo");
    if (area === "prodotti") {
      const item = creaEl("article");
      item.setAttribute("data-prodotto-id", "turncost");
      corpo.append(item);
    }
    if (area === "infrastruttura") {
      const nodo = creaEl("li");
      nodo.setAttribute("data-macchina-id", "server-cloud");
      corpo.append(nodo);
    }
    sec.append(btn, corpo);
    scena.append(sec);
  }
  body.append(scena);
  return { doc, scena, velo };
}

test("risolviArea mappa tutte e cinque le aree, prodotti e macchine", () => {
  assert.deepEqual(risolviArea("prodotti"), { area: "prodotti", dettaglio: null });
  assert.deepEqual(risolviArea("kagami"), { area: "prodotti", dettaglio: "kagami" });
  assert.deepEqual(risolviArea("metodo"), { area: "insight", dettaglio: null });
  assert.deepEqual(risolviArea("server-cloud"), { area: "infrastruttura", dettaglio: "server-cloud" });
  assert.deepEqual(risolviArea("cv"), { area: "cv", dettaglio: null });
  assert.deepEqual(risolviArea("contatti"), { area: "contatti", dettaglio: null });
  assert.deepEqual(risolviArea("", "/it/#insight"), { area: "insight", dettaglio: null });
  assert.equal(risolviArea("risalita", "/"), null);
});

test("collegaPannello apre ogni area via skene-apri, evidenzia dettagli e gestisce Esc/chiusura", () => {
  const { doc, scena, velo } = creaScena();
  const ctrl = collegaPannello(doc);
  assert.ok(ctrl);
  assert.equal(scena.hasAttribute("data-pannello-pronto"), true);

  // Apre prodotto specifico
  scena.dispatchEvent({ type: "skene-apri", detail: { id: "turncost", apre: "/#prodotti" } });
  assert.equal(ctrl.areaAperta(), "prodotti");
  assert.equal(scena.getAttribute("data-pannello-aperto"), "prodotti");
  assert.equal(doc.getElementById("prodotti").hasAttribute("data-aperto"), true);
  assert.equal(doc.getElementById("prodotti").inert, false);
  assert.equal(doc.getElementById("insight").inert, true);
  assert.equal(doc.getElementById("prodotti").querySelector('[data-prodotto-id="turncost"]').hasAttribute("data-selezionato"), true);

  // Switch diretto ad infrastruttura con macchina specifica
  scena.dispatchEvent({ type: "skene-apri", detail: { id: "server-cloud", apre: "/#infrastruttura" } });
  assert.equal(ctrl.areaAperta(), "infrastruttura");
  assert.equal(doc.getElementById("prodotti").hasAttribute("data-aperto"), false);
  assert.equal(doc.getElementById("prodotti").inert, true);
  assert.equal(doc.getElementById("infrastruttura").hasAttribute("data-aperto"), true);
  assert.equal(doc.getElementById("infrastruttura").querySelector('[data-macchina-id="server-cloud"]').hasAttribute("data-selezionato"), true);

  // Escape chiude e ripristina
  doc.dispatchEvent({ type: "keydown", key: "Escape" });
  assert.equal(ctrl.areaAperta(), null);
  assert.equal(scena.hasAttribute("data-pannello-aperto"), false);
  assert.equal(doc.getElementById("infrastruttura").inert, true);

  // Apre contatti e chiude tramite velo
  ctrl.apri("contatti");
  assert.equal(ctrl.areaAperta(), "contatti");
  velo.dispatchEvent({ type: "click" });
  assert.equal(ctrl.areaAperta(), null);

  // skene-chiudi chiude un pannello aperto
  ctrl.apri("cv");
  assert.equal(ctrl.areaAperta(), "cv");
  scena.dispatchEvent({ type: "skene-chiudi" });
  assert.equal(ctrl.areaAperta(), null);

  ctrl.distruggi();
});

test("pannelli come dialog: attributi ARIA, inert sui non aperti, focus all'apertura e restituito alla chiusura", () => {
  const { doc } = creaScena();
  const ctrl = collegaPannello(doc);
  for (const area of AREE) {
    const el = doc.getElementById(area);
    assert.equal(el.getAttribute("role"), "dialog", area);
    assert.equal(el.getAttribute("aria-modal"), "true", area);
    assert.equal(el.getAttribute("aria-labelledby"), `${area}-titolo`, area);
    assert.equal(el.getAttribute("tabindex"), "-1", area);
    assert.equal(el.inert, true, `${area} chiuso deve essere inert`);
    assert.equal(el.querySelector("[data-chiudi-pannello]").hidden, false, area);
  }

  const trigger = creaEl("button");
  trigger._doc = doc;
  trigger.focus();
  assert.equal(doc.activeElement, trigger);

  ctrl.apri("cv");
  const cv = doc.getElementById("cv");
  assert.equal(cv.inert, false);
  assert.equal(doc.getElementById("contatti").inert, true);
  assert.equal(doc.activeElement, cv.querySelector("[data-chiudi-pannello]"), "il focus va al pulsante di chiusura");

  ctrl.chiudi();
  assert.equal(cv.inert, true);
  assert.equal(doc.activeElement, trigger, "alla chiusura il focus torna all'elemento precedente");
  ctrl.distruggi();
});

test("trappola del Tab: dall'ultimo elemento focalizzabile si torna al primo, Maiusc+Tab dal primo all'ultimo", () => {
  const { doc } = creaScena();
  const ctrl = collegaPannello(doc);
  const cv = doc.getElementById("cv");
  const corpo = cv.querySelector(".pannello-corpo");
  const link = creaEl("a");
  link._doc = doc;
  link.setAttribute("href", "https://example.org/");
  const ultimo = creaEl("button");
  ultimo._doc = doc;
  corpo.append(link, ultimo);
  const chiudiBtn = cv.querySelector("[data-chiudi-pannello]");

  ctrl.apri("cv");
  assert.equal(doc.activeElement, chiudiBtn);

  ultimo.focus();
  let ev = { type: "keydown", key: "Tab", shiftKey: false };
  doc.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true);
  assert.equal(doc.activeElement, chiudiBtn, "Tab dall'ultimo torna al primo");

  ev = { type: "keydown", key: "Tab", shiftKey: true };
  doc.dispatchEvent(ev);
  assert.equal(ev.defaultPrevented, true);
  assert.equal(doc.activeElement, ultimo, "Maiusc+Tab dal primo va all'ultimo");

  link.focus();
  ev = { type: "keydown", key: "Tab", shiftKey: false };
  doc.dispatchEvent(ev);
  assert.notEqual(ev.defaultPrevented, true, "a metà percorso il Tab non è intercettato");
  ctrl.distruggi();
});

test("S4: con un pannello aperto la discesa si ferma e la rotella sulla scena scorre il pannello", () => {
  const { doc, scena } = creaScena();
  const fermi = [];
  scena.fermaScorrimento = (f) => fermi.push(f);
  const pannello = collegaPannello(doc);
  scena.dispatchEvent({ type: "skene-apri", detail: { id: "insight", apre: "/#insight" } });
  assert.deepEqual(fermi, [true]);
  const corpo = doc.getElementById("insight")._children.find((c) => c.getAttribute("class") === "pannello-corpo");
  scena.dispatchEvent({ type: "wheel", deltaY: 120, deltaMode: 0 });
  scena.dispatchEvent({ type: "wheel", deltaY: 3, deltaMode: 1 });
  assert.equal(corpo.scrollTop, 168);
  pannello.chiudi();
  assert.deepEqual(fermi, [true, false]);
  scena.dispatchEvent({ type: "wheel", deltaY: 120, deltaMode: 0 });
  assert.equal(corpo.scrollTop, 168, "a pannello chiuso la rotella torna alla discesa");
  pannello.distruggi();
});

test("S4: il corpo dei pannelli porta data-lenis-prevent, così Lenis fermo non ne blocca lo scroll", () => {
  const astro = readFileSync(new URL("../src/components/PannelloArea.astro", import.meta.url), "utf8");
  assert.match(astro, /class="pannello-corpo" data-lenis-prevent/);
});

/** Cronologia finta: back() è asincrono come nel browser, popstate arriva dopo. */
function creaFinestra(via = "/it/") {
  const voci = [{ state: null, url: via }], ascolti = [];
  let i = 0;
  const va = (n) => queueMicrotask(() => { if (!voci[i + n]) return; i += n; for (const f of ascolti) f({ state: voci[i].state }); });
  const url = () => new URL(voci[i].url, "https://esempio.test");
  return {
    voci: () => voci.map((v) => v.url), qui: () => voci[i].url,
    location: { get hash() { return url().hash; }, get pathname() { return url().pathname; }, get search() { return url().search; } },
    history: {
      get state() { return voci[i].state; },
      pushState(state, _, u) { const v = { state, url: new URL(u, url()).href.replace("https://esempio.test", "") }; voci.splice(++i, Infinity, v); },
      replaceState(state, _, u) { voci[i] = { state, url: new URL(u, url()).href.replace("https://esempio.test", "") }; },
      back: () => va(-1), forward: () => va(1),
    },
    addEventListener: (t, f) => { if (t === "popstate") ascolti.push(f); }, removeEventListener() {},
  };
}
const giro = () => new Promise((r) => setTimeout(r));

test("M-21: «indietro» chiude il pannello, «avanti» lo riapre, il focus torna", async () => {
  const { doc } = creaScena(), win = (doc.defaultView = creaFinestra()), ctrl = collegaPannello(doc);
  const da = creaEl("button"); da._doc = doc; da.focus();
  ctrl.apri("cv");
  assert.deepEqual(win.voci(), ["/it/", "/it/#cv"]);
  ctrl.apri("contatti");
  assert.deepEqual(win.voci(), ["/it/", "/it/#contatti"], "da un pannello all'altro resta una voce sola");
  win.history.back(); await giro();
  assert.equal(ctrl.areaAperta(), null);
  assert.equal(win.qui(), "/it/");
  assert.equal(doc.activeElement, da);
  win.history.forward(); await giro();
  assert.equal(ctrl.areaAperta(), "contatti");
});

test("M-21: Esc e bottone non lasciano voci fantasma, neanche riaprendo subito", async () => {
  const { doc } = creaScena(), win = (doc.defaultView = creaFinestra()), ctrl = collegaPannello(doc);
  ctrl.apri("cv");
  doc.dispatchEvent({ type: "keydown", key: "Escape" }); await giro();
  assert.equal(win.qui(), "/it/");
  ctrl.apri("insight");
  assert.deepEqual(win.voci(), ["/it/", "/it/#insight"]);
  ctrl.chiudi(); ctrl.apri("prodotti"); await giro();
  assert.equal(ctrl.areaAperta(), "prodotti");
  assert.deepEqual(win.voci(), ["/it/", "/it/#prodotti"]);
});

test("M-21: da un link con l'ancora non si aggiungono voci e chiudendo l'ancora sparisce", async () => {
  const { doc } = creaScena(), win = (doc.defaultView = creaFinestra("/it/?x=1#cv")), ctrl = collegaPannello(doc);
  assert.equal(ctrl.areaAperta(), "cv");
  assert.equal(win.voci().length, 1);
  ctrl.chiudi(); await giro();
  assert.deepEqual(win.voci(), ["/it/?x=1"]);
  win.history.replaceState(null, "", "#cv"); ctrl.apri("cv"); ctrl.apri("contatti"); ctrl.chiudi(); await giro();
  assert.equal(win.qui(), "/it/?x=1", "la voce di partenza non resta con l'ancora di un pannello chiuso");
});
