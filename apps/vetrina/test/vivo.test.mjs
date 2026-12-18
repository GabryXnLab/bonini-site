import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { caricaVivo, formattaEta, formattaPercentuale, validaIstantanea } from "../src/components/vivo.mjs";

const demoDir = new URL("../../../packages/vivo/demo/", import.meta.url);
const leggiDemo = (nome) => JSON.parse(readFileSync(new URL(nome, demoDir), "utf8"));

function creaNodoDom(tag = "div") {
  const attrs = new Map();
  const children = [];
  const doc = {
    createElement: (t) => creaNodoDomConDoc(t, doc),
    createElementNS: (_ns, t) => creaNodoDomConDoc(t, doc),
  };
  return creaNodoDomConDoc(tag, doc, attrs, children);
}

function creaNodoDomConDoc(tag, doc, attrs = new Map(), children = []) {
  const listeners = new Map();
  const nodo = {
    tagName: tag.toUpperCase(),
    ownerDocument: doc,
    textContent: "",
    _children: children,
    append(...nodes) {
      for (const n of nodes) children.push(n);
    },
    replaceChildren(...nodes) {
      children.length = 0;
      for (const n of nodes) children.push(n);
    },
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    hasAttribute(k) { return attrs.has(k); },
    removeAttribute(k) { attrs.delete(k); },
    addEventListener(t, fn) {
      if (!listeners.has(t)) listeners.set(t, []);
      listeners.get(t).push(fn);
    },
    get firstElementChild() {
      return children[0] ?? null;
    },
    querySelector(sel) {
      return nodo.querySelectorAll(sel)[0] ?? null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (cur) => {
        for (const c of cur._children ?? []) {
          if (
            (sel === "[data-vivo-dinamico]" && c.hasAttribute("data-vivo-dinamico")) ||
            (sel === "[data-vivo-riprova]" && c.hasAttribute("data-vivo-riprova")) ||
            (sel === "time[data-eta]" && c.tagName === "TIME" && c.hasAttribute("data-eta")) ||
            (sel.startsWith(".") && (c.getAttribute("class") ?? "").split(" ").includes(sel.slice(1)))
          ) {
            out.push(c);
          }
          walk(c);
        }
      };
      walk(nodo);
      return out;
    },
  };
  return nodo;
}

function creaContenitore(lingua = "it") {
  const box = creaNodoDom("section");
  box.setAttribute("data-vivo-stato", "statico");
  box.setAttribute("data-lingua", lingua);
  box.setAttribute("data-vivo-endpoint", "/api/v1/vivo.json");
  const din = creaNodoDomConDoc("div", box.ownerDocument);
  din.setAttribute("data-vivo-dinamico", "");
  box.append(din);
  return { box, din };
}

test("validaIstantanea accetta tutte e cinque le fixture di packages/vivo/demo", () => {
  for (const nome of ["fresca.json", "incidente-chiuso.json", "parziale.json", "sconosciuta.json", "vecchia.json"]) {
    assert.equal(validaIstantanea(leggiDemo(nome)), true, nome);
  }
  assert.equal(validaIstantanea(null), false);
  assert.equal(validaIstantanea({ stato: { v: 2 }, lento: { v: 1 } }), false);
  const rotta = leggiDemo("fresca.json");
  rotta.stato.gruppi[0].giorni90 = "abc";
  assert.equal(validaIstantanea(rotta), false);
});

test("formattaPercentuale gestisce null senza inventare numeri", () => {
  assert.equal(formattaPercentuale(null), "—");
  assert.equal(formattaPercentuale(99.9), "99.9%");
});

test("caricaVivo gestisce 200 (fresca e incidente-chiuso), 503/404 statico, schema invalido ed errore di rete", async () => {
  const { box, din } = creaContenitore("it");

  // 1. Risposta valida 200
  const fresca = leggiDemo("fresca.json");
  const ok = await caricaVivo(box, {
    fetchFn: async () => ({ status: 200, ok: true, json: async () => fresca }),
  });
  assert.equal(ok.stato, "vivo");
  assert.equal(box.getAttribute("data-vivo-stato"), "vivo");
  assert.equal(box.hasAttribute("aria-busy"), false);
  assert.equal(din._children.length, 1);

  // 2. Incidenti chiusi renderizzati
  const conIncidente = leggiDemo("incidente-chiuso.json");
  const okInc = await caricaVivo(box, {
    lingua: "en",
    fetchFn: async () => ({ status: 200, ok: true, json: async () => conIncidente }),
  });
  assert.equal(okInc.stato, "vivo");

  // 3. 503 / 404 dopo una risposta buona → resta l'ultimo dato noto (stato «istantanea»)
  for (const code of [404, 503]) {
    const res = await caricaVivo(box, {
      fetchFn: async () => ({ status: code, ok: false }),
    });
    assert.equal(res.stato, "istantanea");
    assert.equal(box.getAttribute("data-vivo-stato"), "istantanea");
  }

  // 4. Schema invalido → errore
  const badSchema = await caricaVivo(box, {
    fetchFn: async () => ({ status: 200, ok: true, json: async () => ({ stato: { v: 99 } }) }),
  });
  assert.equal(badSchema.stato, "errore");
  assert.equal(box.getAttribute("data-vivo-stato"), "errore");

  // 5. Errore di rete → errore
  const netErr = await caricaVivo(box, {
    fetchFn: async () => { throw new Error("network down"); },
  });
  assert.equal(netErr.stato, "errore");
  assert.equal(box.getAttribute("data-vivo-stato"), "errore");
});

// Testo visibile di un sottoalbero del DOM finto (textContent proprio più quello dei figli).
const testo = (n) => `${n.textContent ?? ""}${(n._children ?? []).map(testo).join("")}`;
const ORA = Date.parse("2026-12-13T10:30:00Z"); // 15 minuti dopo le demo fresche

test("formattaEta: minuti, ore, giorni; vuota su un istante illeggibile", () => {
  assert.equal(formattaEta("2026-12-13T10:15:00Z", ORA, "en"), "15 minutes ago");
  assert.equal(formattaEta("2026-12-13T07:30:00Z", ORA, "it"), "3 ore fa");
  assert.equal(formattaEta("2026-12-11T10:15:00Z", ORA, "it"), "2 giorni fa");
  assert.equal(formattaEta("non-una-data", ORA, "it"), "");
});

test("i numeri portano la loro età; la demo vecchia si dichiara vecchia, la fresca no", async () => {
  for (const [nome, vecchia] of [["fresca.json", false], ["vecchia.json", true]]) {
    const { box, din } = creaContenitore("it");
    const r = await caricaVivo(box, { ora: ORA, fetchFn: async () => ({ status: 200, ok: true, json: async () => leggiDemo(nome) }) });
    assert.equal(r.stato, "vivo", nome);
    const eta = din.querySelectorAll("time[data-eta]");
    assert.equal(eta.length, 2, `${nome}: età di stato e di lento`);
    assert.equal(eta[0].getAttribute("datetime"), leggiDemo(nome).stato.generato_il);
    assert.equal(box.hasAttribute("data-vivo-vecchio"), vecchia, nome);
    assert.equal(din.querySelectorAll(".vivo-avviso-vecchio").length, vecchia ? 1 : 0, nome);
  }
});

test("«sconosciuto» è uno stato a sé: tutta sconosciuta cambia vista, parziale no; nessun numero inventato", async () => {
  const { box, din } = creaContenitore("it");
  const tutta = await caricaVivo(box, { ora: ORA, fetchFn: async () => ({ status: 200, ok: true, json: async () => leggiDemo("sconosciuta.json") }) });
  assert.equal(tutta.stato, "sconosciuto");
  assert.equal(box.getAttribute("data-vivo-stato"), "sconosciuto");
  assert.equal(din.querySelectorAll(".vivo-sconosciuto").length, 1);
  assert.equal(din.querySelectorAll(".vivo-gruppo").length, 0, "nessun gruppo vuoto accanto alla vista");
  assert.doesNotMatch(testo(din), /NaN|undefined|null/);

  const parz = await caricaVivo(box, { ora: ORA, fetchFn: async () => ({ status: 200, ok: true, json: async () => leggiDemo("parziale.json") }) });
  assert.equal(parz.stato, "vivo");
  assert.equal(din.querySelectorAll(".vivo-sconosciuto").length, 0);
  assert.match(testo(din), /Sconosciuto/);
  assert.match(testo(din), /—/);
  assert.doesNotMatch(testo(din), /NaN|undefined|null/);
});

test("senza API resta l'istantanea del build (stato «istantanea»), con l'età riscritta; senza istantanea «statico»", async () => {
  const { box, din } = creaContenitore("it");
  const ist = creaNodoDomConDoc("div", box.ownerDocument);
  ist.setAttribute("data-vivo-istantanea", "");
  const t = creaNodoDomConDoc("time", box.ownerDocument);
  t.setAttribute("datetime", "2026-12-13T10:15:00Z");
  t.setAttribute("data-eta", "");
  t.textContent = "2026-12-13";
  ist.append(t);
  din.append(ist);
  for (const code of [404, 503]) {
    const r = await caricaVivo(box, { ora: ORA, fetchFn: async () => ({ status: code, ok: false }) });
    assert.equal(r.stato, "istantanea");
    assert.equal(box.getAttribute("data-vivo-stato"), "istantanea");
    assert.equal(din._children[0], ist, "l'istantanea non si tocca");
    assert.equal(t.textContent, "15 minuti fa");
  }
  const vuoto = creaContenitore("it");
  assert.equal((await caricaVivo(vuoto.box, { fetchFn: async () => ({ status: 404, ok: false }) })).stato, "statico");
});
