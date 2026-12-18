import { test } from "node:test";
import assert from "node:assert/strict";
import { inviaModulo, validaCampi } from "../src/components/contatti.mjs";

function creaNodo(tag = "div") {
  const attrs = new Map();
  const children = [];
  const doc = {
    createElement: (t) => creaNodoConDoc(t, doc),
  };
  return creaNodoConDoc(tag, doc, attrs, children);
}

function creaNodoConDoc(tag, doc, attrs = new Map(), children = []) {
  const nodo = {
    tagName: tag.toUpperCase(),
    ownerDocument: doc,
    value: "",
    disabled: false,
    hidden: false,
    textContent: "",
    focused: false,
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
    focus() { nodo.focused = true; },
    querySelector(sel) { return nodo.querySelectorAll(sel)[0] ?? null; },
    querySelectorAll(sel) {
      const out = [];
      const walk = (cur) => {
        for (const c of cur._children ?? []) {
          if (
            (sel.startsWith('[name="') && c.getAttribute("name") === sel.slice(7, -2)) ||
            (sel.startsWith('[data-errore-campo="') && c.getAttribute("data-errore-campo") === sel.slice(20, -2)) ||
            (sel === "[data-modulo-esito]" && c.hasAttribute("data-modulo-esito")) ||
            (sel === "[data-contatore-messaggio]" && c.hasAttribute("data-contatore-messaggio")) ||
            (sel === 'button[type="submit"]' && c.tagName === "BUTTON" && c.getAttribute("type") === "submit")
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

function creaForm(lingua = "it", demo = true) {
  const form = creaNodo("form");
  form.setAttribute("action", "/invia");
  form.setAttribute("data-lingua", lingua);
  form.setAttribute("data-modo-demo", demo ? "true" : "false");
  form.reset = () => {
    for (const nome of ["nome", "email", "messaggio", "sito_web", "cf-turnstile-response"]) {
      const el = form.querySelector(`[name="${nome}"]`);
      if (el) el.value = "";
    }
  };

  for (const nome of ["nome", "email", "messaggio", "sito_web", "cf-turnstile-response"]) {
    const input = creaNodoConDoc("input", form.ownerDocument);
    input.setAttribute("name", nome);
    form.append(input);
    if (nome === "nome" || nome === "email" || nome === "messaggio") {
      const err = creaNodoConDoc("p", form.ownerDocument);
      err.setAttribute("data-errore-campo", nome);
      err.hidden = true;
      form.append(err);
    }
  }
  const cont = creaNodoConDoc("span", form.ownerDocument);
  cont.setAttribute("data-contatore-messaggio", "");
  const btn = creaNodoConDoc("button", form.ownerDocument);
  btn.setAttribute("type", "submit");
  const esito = creaNodoConDoc("div", form.ownerDocument);
  esito.setAttribute("data-modulo-esito", "");
  esito.hidden = true;
  form.append(cont, btn, esito);
  return form;
}

test("validaCampi controlla nome, email e limite 5000 caratteri del messaggio", () => {
  assert.deepEqual(validaCampi({ nome: "", email: "x", messaggio: "" }), ["nome", "email", "messaggio"]);
  assert.deepEqual(validaCampi({ nome: "Ada", email: "ada@example.org", messaggio: "Ciao" }), []);
  assert.deepEqual(validaCampi({ nome: "Ada", email: "ada@example.org", messaggio: "a".repeat(5001) }), ["messaggio"]);
});

test("inviaModulo: 200 ok e 200 demo con riepilogo", async () => {
  const form = creaForm("it", true);
  form.querySelector('[name="nome"]').value = "Ada";
  form.querySelector('[name="email"]').value = "ada@example.org";
  form.querySelector('[name="messaggio"]').value = "Richiesta di prova";

  let chiamata = null;
  const r1 = await inviaModulo(form, {
    fetchFn: async (url, init) => {
      chiamata = { url, init };
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    },
  });
  assert.equal(r1.stato, "ok");
  assert.equal(chiamata.url, "/invia");
  assert.equal(chiamata.init.headers.accept, "application/json");
  assert.equal(JSON.parse(chiamata.init.body).sito_web, "");
  assert.equal(form.getAttribute("data-stato"), "ok");
  assert.equal(form.querySelector("[data-modulo-esito]").getAttribute("data-esito-tipo"), "ok");

  // Demo con riepilogo
  form.querySelector('[name="nome"]').value = "Ada";
  form.querySelector('[name="email"]').value = "ada@example.org";
  form.querySelector('[name="messaggio"]').value = "Messaggio demo";
  const r2 = await inviaModulo(form, {
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        demo: true,
        riepilogo: { oggetto: "Nuovo contatto", testo: "Corpo prova", allegati: [] },
      }),
    }),
  });
  assert.equal(r2.stato, "ok");
  assert.equal(r2.demo, true);
});

test("inviaModulo: errori 400 per campo, 403/429/502 e errore di rete", async () => {
  const form = creaForm("en", false);
  form.querySelector('[name="nome"]').value = "Ada";
  form.querySelector('[name="email"]').value = "ada@example.org";
  form.querySelector('[name="messaggio"]').value = "Hello";

  const r400 = await inviaModulo(form, {
    fetchFn: async () => ({
      ok: false,
      status: 400,
      json: async () => ({ ok: false, errore: 400, campi: ["email", "messaggio"] }),
    }),
  });
  assert.equal(r400.stato, "errore-campi");
  assert.deepEqual(r400.campi, ["email", "messaggio"]);
  assert.equal(form.querySelector('[name="email"]').getAttribute("aria-invalid"), "true");
  assert.equal(form.querySelector('[name="email"]').focused, true);
  assert.equal(form.querySelector('[data-errore-campo="messaggio"]').hidden, false);

  for (const code of [403, 429, 502]) {
    const r = await inviaModulo(form, {
      fetchFn: async () => ({
        ok: false,
        status: code,
        json: async () => ({ ok: false, errore: code }),
      }),
    });
    assert.equal(r.stato, "errore-http");
    assert.equal(r.codice, code);
    assert.equal(form.querySelector("[data-modulo-esito]").getAttribute("data-esito-tipo"), "errore");
  }

  const rRete = await inviaModulo(form, {
    fetchFn: async () => { throw new Error("offline"); },
  });
  assert.equal(rRete.stato, "errore-rete");
  assert.equal(form.getAttribute("data-stato"), "errore-rete");
  assert.equal(form.querySelector('button[type="submit"]').disabled, false);
});
