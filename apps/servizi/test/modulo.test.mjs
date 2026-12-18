import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_MESSAGGIO, inviaModulo, validaCampi } from "../src/lib/modulo.mjs";

function creaNodo(tag = "div") {
  const doc = {
    createElement: (t) => creaNodoConDoc(t, doc),
  };
  return creaNodoConDoc(tag, doc);
}

function creaNodoConDoc(tag, doc) {
  const attrs = new Map();
  const children = [];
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
      children.push(...nodes);
    },
    replaceChildren(...nodes) {
      children.length = 0;
      children.push(...nodes);
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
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
    focus() {
      nodo.focused = true;
    },
    querySelector(sel) {
      return nodo.querySelectorAll(sel)[0] ?? null;
    },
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

function creaForm(lingua = "it") {
  const form = creaNodo("form");
  form.setAttribute("action", "/invia");
  form.setAttribute("data-lingua", lingua);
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

test("validaCampi controlla nome, email e limite 5000 caratteri", () => {
  assert.deepEqual(validaCampi({ nome: "", email: "x", messaggio: "" }), ["nome", "email", "messaggio"]);
  assert.deepEqual(validaCampi({ nome: "Mario", email: "mario@example.org", messaggio: "Salve" }), []);
  assert.deepEqual(
    validaCampi({ nome: "Mario", email: "mario@example.org", messaggio: "x".repeat(MAX_MESSAGGIO + 1) }),
    ["messaggio"],
  );
});

test("inviaModulo: 200 ok, prefisso tema scelto, 200 demo con riepilogo", async () => {
  const form = creaForm("it");
  form.setAttribute("data-tema-etichetta", "Tema scelto");
  form.setAttribute("data-tema-scelto", "Cantina & Vino");
  form.querySelector('[name="nome"]').value = "Lucia";
  form.querySelector('[name="email"]').value = "lucia@example.org";
  form.querySelector('[name="messaggio"]').value = "Vorrei un sito";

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
  const body = JSON.parse(chiamata.init.body);
  assert.equal(body.sito_web, "");
  assert.ok(body.messaggio.startsWith("[Tema scelto: Cantina & Vino]\nVorrei un sito"));
  assert.equal(form.getAttribute("data-stato"), "ok");
  assert.equal(form.querySelector("[data-modulo-esito]").getAttribute("data-esito-tipo"), "ok");

  form.querySelector('[name="nome"]').value = "Lucia";
  form.querySelector('[name="email"]').value = "lucia@example.org";
  form.querySelector('[name="messaggio"]').value = "Prova demo";
  const r2 = await inviaModulo(form, {
    fetchFn: async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        demo: true,
        riepilogo: { oggetto: "Contatto", testo: "Corpo" },
      }),
    }),
  });
  assert.equal(r2.stato, "ok");
  assert.equal(r2.demo, true);
});

test("inviaModulo: 400 campi[], 403/429/502, errore di rete e reset Turnstile", async () => {
  const form = creaForm("en");
  form.querySelector('[name="nome"]').value = "Sam";
  form.querySelector('[name="email"]').value = "sam@example.org";
  form.querySelector('[name="messaggio"]').value = "Hello";

  let resetChiamato = 0;
  const r400 = await inviaModulo(form, {
    resetTurnstile: () => {
      resetChiamato++;
    },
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
  assert.equal(resetChiamato, 1);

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
    fetchFn: async () => {
      throw new Error("offline");
    },
  });
  assert.equal(rRete.stato, "errore-rete");
  assert.equal(form.getAttribute("data-stato"), "errore-rete");
  assert.equal(form.querySelector('button[type="submit"]').disabled, false);
});
