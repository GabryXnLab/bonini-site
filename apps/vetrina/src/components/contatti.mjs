// Logica del modulo di contatto: validazione campi, invio JSON a POST /invia, gestione stati ed errori.
// Nessun innerHTML su dati esterni; Turnstile caricato solo quando PUBLIC_TURNSTILE_SITEKEY è configurata.
import { TESTI } from "./testi.mjs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_MESSAGGIO = 5000;
const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export function validaCampi({ nome = "", email = "", messaggio = "" }) {
  const errori = [];
  if (!String(nome).trim()) errori.push("nome");
  const e = String(email).trim();
  if (!e || !EMAIL_RE.test(e)) errori.push("email");
  const m = String(messaggio).trim();
  if (!m || String(messaggio).length > MAX_MESSAGGIO) errori.push("messaggio");
  return errori;
}

function leggiCampo(form, nome) {
  return form.querySelector(`[name="${nome}"]`);
}

function impostaErroreCampo(form, nomeCampo, attivo, lingua) {
  const t = TESTI[lingua]?.contatti ?? TESTI.en.contatti;
  const messaggi = {
    nome: t.erroreCampoNome,
    email: t.erroreCampoEmail,
    messaggio: t.erroreCampoMessaggio,
  };
  const input = leggiCampo(form, nomeCampo);
  const slot = form.querySelector(`[data-errore-campo="${nomeCampo}"]`);
  if (input) {
    if (attivo) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
  if (slot) {
    slot.textContent = attivo ? messaggi[nomeCampo] ?? t.erroreCampi : "";
    slot.hidden = !attivo;
  }
}

function mostraEsito(form, tipo, messaggio, riepilogo = null, lingua = "en") {
  const box = form.querySelector("[data-modulo-esito]");
  if (!box) return;
  const doc = form.ownerDocument ?? document;
  const t = TESTI[lingua]?.contatti ?? TESTI.en.contatti;
  box.setAttribute("data-esito-tipo", tipo);
  box.setAttribute("role", tipo === "ok" ? "status" : "alert");
  box.hidden = false;

  const nodi = [];
  const p = doc.createElement("p");
  p.setAttribute("class", "esito-testo");
  p.textContent = messaggio;
  nodi.push(p);

  if (riepilogo && typeof riepilogo === "object") {
    const det = doc.createElement("div");
    det.setAttribute("class", "esito-riepilogo");
    const h = doc.createElement("p");
    h.setAttribute("class", "esito-riepilogo-titolo");
    h.textContent = t.riepilogoDemoTitolo;
    det.append(h);
    if (riepilogo.oggetto) {
      const ogg = doc.createElement("p");
      ogg.setAttribute("class", "esito-riepilogo-oggetto");
      ogg.textContent = String(riepilogo.oggetto);
      det.append(ogg);
    }
    if (riepilogo.testo) {
      const pre = doc.createElement("pre");
      pre.setAttribute("class", "esito-riepilogo-corpo");
      pre.textContent = String(riepilogo.testo);
      det.append(pre);
    }
    nodi.push(det);
  }

  box.replaceChildren(...nodi);
}

function nascondiEsito(form) {
  const box = form.querySelector("[data-modulo-esito]");
  if (!box) return;
  box.hidden = true;
  box.removeAttribute("data-esito-tipo");
  box.replaceChildren();
}

export async function inviaModulo(form, opzioni = {}) {
  if (!form) return { stato: "errore-rete" };
  const lingua = opzioni.lingua ?? form.getAttribute("data-lingua") ?? "en";
  const t = TESTI[lingua]?.contatti ?? TESTI.en.contatti;
  const fetchFn = opzioni.fetchFn ?? globalThis.fetch;

  const nomeEl = leggiCampo(form, "nome");
  const emailEl = leggiCampo(form, "email");
  const msgEl = leggiCampo(form, "messaggio");
  const escaEl = leggiCampo(form, "sito_web");
  const turnstileEl = leggiCampo(form, "cf-turnstile-response");
  const btn = form.querySelector('button[type="submit"]');

  const payload = {
    nome: nomeEl?.value ?? "",
    email: emailEl?.value ?? "",
    messaggio: msgEl?.value ?? "",
    sito_web: escaEl?.value ?? "",
    "cf-turnstile-response": turnstileEl?.value ?? "",
  };

  for (const c of ["nome", "email", "messaggio"]) impostaErroreCampo(form, c, false, lingua);
  nascondiEsito(form);

  const invalidi = validaCampi(payload);
  if (invalidi.length > 0) {
    for (const c of invalidi) impostaErroreCampo(form, c, true, lingua);
    mostraEsito(form, "errore", t.erroreCampi, null, lingua);
    form.setAttribute("data-stato", "errore-campi");
    leggiCampo(form, invalidi[0])?.focus?.();
    return { stato: "errore-campi", campi: invalidi };
  }

  form.setAttribute("data-stato", "invio");
  form.setAttribute("aria-busy", "true");
  if (btn) btn.disabled = true;

  try {
    const res = await fetchFn(form.getAttribute("action") || "/invia", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (res.ok && data?.ok) {
      form.setAttribute("data-stato", "ok");
      form.reset?.();
      aggiornaContatore(form);
      const testo = data.demo ? t.esitoDemoOk : t.esitoOk;
      mostraEsito(form, "ok", testo, data.demo ? data.riepilogo : null, lingua);
      return { stato: "ok", demo: Boolean(data.demo), dati: data };
    }

    if (res.status === 400 && Array.isArray(data?.campi) && data.campi.length > 0) {
      for (const c of data.campi) impostaErroreCampo(form, c, true, lingua);
      mostraEsito(form, "errore", t.erroreCampi, null, lingua);
      form.setAttribute("data-stato", "errore-campi");
      leggiCampo(form, data.campi[0])?.focus?.();
      return { stato: "errore-campi", campi: data.campi };
    }

    const demoStatico = form.getAttribute("data-modo-demo") === "true" && (res.status === 404 || res.status === 405);
    const codice = data?.errore ?? res.status;
    let messaggioErrore = t.erroreGenerico;
    if (demoStatico) messaggioErrore = t.demoStatico;
    else if (codice === 403) messaggioErrore = t.errore403;
    else if (codice === 429) messaggioErrore = t.errore429;
    else if (codice === 502) messaggioErrore = t.errore502;

    form.setAttribute("data-stato", "errore-http");
    mostraEsito(form, "errore", messaggioErrore, null, lingua);
    return { stato: "errore-http", codice };
  } catch {
    form.setAttribute("data-stato", "errore-rete");
    mostraEsito(form, "errore", t.erroreRete, null, lingua);
    return { stato: "errore-rete" };
  } finally {
    form.removeAttribute("aria-busy");
    if (btn) btn.disabled = false;
  }
}

function aggiornaContatore(form) {
  const msgEl = leggiCampo(form, "messaggio");
  const cont = form.querySelector("[data-contatore-messaggio]");
  if (msgEl && cont) {
    cont.textContent = `${String(msgEl.value ?? "").length} / ${MAX_MESSAGGIO}`;
  }
}

function caricaTurnstile(form) {
  const sitekey = form.getAttribute("data-turnstile-sitekey")?.trim();
  const slot = form.querySelector("[data-turnstile-slot]");
  if (!sitekey || !slot || slot.hasAttribute("data-turnstile-montato")) return;
  slot.setAttribute("data-turnstile-montato", "");

  const doc = form.ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  const monta = () => {
    if (!win.turnstile?.render) return;
    win.turnstile.render(slot, { sitekey, theme: "dark" });
  };

  if (win.turnstile) {
    monta();
    return;
  }
  const esistente = doc.querySelector('script[data-turnstile-script]');
  if (esistente) {
    esistente.addEventListener("load", monta, { once: true });
    return;
  }
  const s = doc.createElement("script");
  s.src = TURNSTILE_SRC;
  s.async = true;
  s.defer = true;
  s.setAttribute("data-turnstile-script", "");
  s.addEventListener("load", monta, { once: true });
  doc.head?.append(s);
}

export function collegaContatti(radice = document, opzioni = {}) {
  const forms = [...radice.querySelectorAll("[data-modulo-contatti]")];
  if (!forms.length) return () => {};

  const win = (radice.ownerDocument ?? radice).defaultView ?? (typeof window !== "undefined" ? window : null);
  const inviato = Boolean(win && new URLSearchParams(win.location.search).get("inviato") === "1");
  const pulizie = [];

  for (const form of forms) {
    const lingua = form.getAttribute("data-lingua") ?? "en";
    const t = TESTI[lingua]?.contatti ?? TESTI.en.contatti;
    aggiornaContatore(form);

    if (inviato) {
      form.setAttribute("data-stato", "ok");
      mostraEsito(form, "ok", t.inviatoSenzaJs, null, lingua);
    }

    caricaTurnstile(form);

    const suSubmit = (ev) => {
      ev.preventDefault();
      void inviaModulo(form, { ...opzioni, lingua });
    };
    const suInput = (ev) => {
      const target = ev.target;
      const nomeCampo = target?.getAttribute?.("name");
      if (nomeCampo === "messaggio") aggiornaContatore(form);
      if (nomeCampo === "nome" || nomeCampo === "email" || nomeCampo === "messaggio") {
        if (target.getAttribute("aria-invalid") === "true") {
          impostaErroreCampo(form, nomeCampo, false, lingua);
        }
      }
    };

    form.addEventListener("submit", suSubmit);
    form.addEventListener("input", suInput);
    pulizie.push(() => {
      form.removeEventListener("submit", suSubmit);
      form.removeEventListener("input", suInput);
    });
  }

  return () => {
    for (const fn of pulizie) fn();
  };
}
