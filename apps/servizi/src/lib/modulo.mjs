import { ACTION_MODULO, ERRORI_MODULO } from "./modulo-testi.mjs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MAX_MESSAGGIO = 5000;
export const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Valida i campi del modulo contatto prima o al posto del server.
 * @param {{ nome?: string, email?: string, messaggio?: string }} campi
 * @returns {Array<"nome"|"email"|"messaggio">}
 */
export function validaCampi({ nome = "", email = "", messaggio = "" }) {
  const errori = [];
  if (!String(nome).trim()) errori.push("nome");
  const e = String(email).trim();
  if (!e || !EMAIL_RE.test(e)) errori.push("email");
  const m = String(messaggio);
  if (!m.trim() || m.length > MAX_MESSAGGIO) errori.push("messaggio");
  return errori;
}

function leggiCampo(form, nome) {
  return form.querySelector(`[name="${nome}"]`);
}

function testiModulo(lingua) {
  const l = lingua === "en" ? "en" : "it";
  const m = ERRORI_MODULO[l];
  return { base: m, err: m };
}

function impostaErroreCampo(form, nomeCampo, attivo, lingua) {
  const { err } = testiModulo(lingua);
  const messaggi = {
    nome: err.erroreNome,
    email: err.erroreEmail,
    messaggio: err.erroreMessaggio,
  };
  const input = leggiCampo(form, nomeCampo);
  const slot = form.querySelector(`[data-errore-campo="${nomeCampo}"]`);
  if (input) {
    if (attivo) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }
  if (slot) {
    slot.textContent = attivo ? messaggi[nomeCampo] ?? err.erroreCampi : "";
    slot.hidden = !attivo;
  }
}

function mostraEsito(form, tipo, messaggio, riepilogo = null, lingua = "it") {
  const box = form.querySelector("[data-modulo-esito]");
  if (!box) return;
  const doc = form.ownerDocument ?? document;
  const { err } = testiModulo(lingua);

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
    const titolo = doc.createElement("p");
    titolo.setAttribute("class", "esito-riepilogo-titolo");
    titolo.textContent = err.riepilogoDemo;
    det.append(titolo);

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

export function aggiornaContatore(form) {
  const msgEl = leggiCampo(form, "messaggio");
  const cont = form.querySelector("[data-contatore-messaggio]");
  if (msgEl && cont) {
    cont.textContent = `${String(msgEl.value ?? "").length} / ${MAX_MESSAGGIO}`;
  }
}

/**
 * Invia il modulo verso POST /invia (stessa origine) gestendo stati:
 * invio, ok, errore-campi (400), errore-http (403/429/502) ed errore-rete.
 * @param {HTMLFormElement} form
 * @param {{ fetchFn?: typeof fetch, lingua?: "it"|"en", resetTurnstile?: () => void }} [opzioni]
 */
export async function inviaModulo(form, opzioni = {}) {
  if (!form) return { stato: "errore-rete" };
  const lingua = opzioni.lingua ?? form.getAttribute("data-lingua") ?? "it";
  const { base, err } = testiModulo(lingua);
  const fetchFn = opzioni.fetchFn ?? globalThis.fetch;

  const nomeEl = leggiCampo(form, "nome");
  const emailEl = leggiCampo(form, "email");
  const msgEl = leggiCampo(form, "messaggio");
  const escaEl = leggiCampo(form, "sito_web");
  const turnstileEl = leggiCampo(form, "cf-turnstile-response");
  const btn = form.querySelector('button[type="submit"]');

  const messaggioOriginale = String(msgEl?.value ?? "");
  const temaScelto = form.getAttribute("data-tema-scelto") ?? "";
  const temaLabel = form.getAttribute("data-tema-etichetta") ?? "";
  const messaggioFinale =
    temaScelto && messaggioOriginale.trim()
      ? `[${temaLabel}: ${temaScelto}]\n${messaggioOriginale}`
      : messaggioOriginale;

  const payload = {
    nome: String(nomeEl?.value ?? ""),
    email: String(emailEl?.value ?? ""),
    messaggio: messaggioFinale,
    sito_web: String(escaEl?.value ?? ""),
    "cf-turnstile-response": String(turnstileEl?.value ?? ""),
  };

  for (const c of ["nome", "email", "messaggio"]) impostaErroreCampo(form, c, false, lingua);
  nascondiEsito(form);

  const invalidi = validaCampi({
    nome: payload.nome,
    email: payload.email,
    messaggio: messaggioOriginale,
  });
  if (invalidi.length > 0) {
    for (const c of invalidi) impostaErroreCampo(form, c, true, lingua);
    mostraEsito(form, "errore", err.erroreCampi, null, lingua);
    form.setAttribute("data-stato", "errore-campi");
    leggiCampo(form, invalidi[0])?.focus?.();
    return { stato: "errore-campi", campi: invalidi };
  }

  form.setAttribute("data-stato", "invio");
  form.setAttribute("aria-busy", "true");
  if (btn) btn.disabled = true;
  mostraEsito(form, "invio", base.invio, null, lingua);

  try {
    const res = await fetchFn(form.getAttribute("action") || ACTION_MODULO, {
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
      mostraEsito(form, "ok", base.ok, data.demo ? data.riepilogo : null, lingua);
      return { stato: "ok", demo: Boolean(data.demo), dati: data };
    }

    if (res.status === 400 && Array.isArray(data?.campi) && data.campi.length > 0) {
      for (const c of data.campi) impostaErroreCampo(form, c, true, lingua);
      mostraEsito(form, "errore", err.erroreCampi, null, lingua);
      form.setAttribute("data-stato", "errore-campi");
      leggiCampo(form, data.campi[0])?.focus?.();
      return { stato: "errore-campi", campi: data.campi };
    }

    const codice = data?.errore ?? res.status;
    let msgErrore = base.errore;
    if (codice === 403) msgErrore = err.errore403;
    else if (codice === 429) msgErrore = err.errore429;
    else if (codice === 502) msgErrore = err.errore502;

    form.setAttribute("data-stato", "errore-http");
    mostraEsito(form, "errore", msgErrore, null, lingua);
    return { stato: "errore-http", codice };
  } catch {
    form.setAttribute("data-stato", "errore-rete");
    mostraEsito(form, "errore", err.erroreRete, null, lingua);
    return { stato: "errore-rete" };
  } finally {
    form.removeAttribute("aria-busy");
    if (btn) btn.disabled = false;
    opzioni.resetTurnstile?.();
  }
}

/**
 * Carica Turnstile solo quando l'utente interagisce col modulo (mai al caricamento).
 * @param {HTMLFormElement} form
 * @param {(widgetId: string) => void} [onWidget]
 */
export function caricaTurnstile(form, onWidget) {
  const sitekey = form.getAttribute("data-turnstile-sitekey")?.trim();
  const slot = form.querySelector("[data-turnstile-slot]");
  if (!sitekey || !slot || slot.hasAttribute("data-turnstile-montato")) return;
  slot.setAttribute("data-turnstile-montato", "");

  const doc = form.ownerDocument ?? document;
  const win = doc.defaultView ?? window;
  const tema = doc.documentElement.getAttribute("data-tema") === "scuro" ? "dark" : "light";

  const monta = () => {
    if (!win.turnstile?.render) return;
    const id = win.turnstile.render(slot, { sitekey, theme: tema });
    if (id && onWidget) onWidget(id);
  };

  if (win.turnstile) {
    monta();
    return;
  }

  const esistente = doc.querySelector("script[data-turnstile-script]");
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

/**
 * Collega modulo, chip argomenti, chip ?tema=, copia email e sigillo antispam.
 * @param {ParentNode} [radice]
 */
export function collegaModulo(radice = document) {
  const form = radice.querySelector("#modulo-contatto");
  if (!form) return () => {};

  const lingua = form.getAttribute("data-lingua") === "en" ? "en" : "it";
  const { err } = testiModulo(lingua);
  form.setAttribute("novalidate", "");
  aggiornaContatore(form);

  const win = (form.ownerDocument ?? document).defaultView ?? window;
  const params = new URLSearchParams(win.location.search);

  if (params.get("inviato") === "1") {
    form.setAttribute("data-stato", "ok");
    mostraEsito(form, "ok", err.inviatoSenzaJs, null, lingua);
  }

  // ?tema=<id> dalla galleria temi
  const chipTema = form.querySelector("[data-tema-chip]");
  const nomiTemi = form.dataset.temi ? JSON.parse(form.dataset.temi) : {};
  const idTema = params.get("tema") ?? "";
  if (chipTema && Object.hasOwn(nomiTemi, idTema)) {
    const nomeTema = nomiTemi[idTema];
    form.setAttribute("data-tema-scelto", nomeTema);
    chipTema.querySelector("strong").textContent = nomeTema;
    chipTema.hidden = false;
    chipTema.querySelector("button")?.addEventListener("click", () => {
      form.removeAttribute("data-tema-scelto");
      chipTema.hidden = true;
      const u = new URL(win.location.href);
      u.searchParams.delete("tema");
      win.history.replaceState(null, "", u);
    });
  }

  // Chip argomenti
  const messaggio = form.querySelector('textarea[name="messaggio"]');
  const chips = [...radice.querySelectorAll("[data-argomenti] .chip")];
  const scegliArgomento = (chip) => {
    if (!chip || !messaggio) return;
    const precedente = chips.find((x) => x.getAttribute("aria-pressed") === "true");
    const vecchio = precedente?.dataset.testo ?? "";
    chips.forEach((x) => x.setAttribute("aria-pressed", String(x === chip)));
    if (!messaggio.value || (vecchio && messaggio.value.startsWith(vecchio))) {
      messaggio.value = (chip.dataset.testo ?? "") + messaggio.value.slice(vecchio.length);
      aggiornaContatore(form);
    }
  };
  chips.forEach((c) => c.addEventListener("click", () => scegliArgomento(c)));
  const servizio = params.get("servizio");
  if (servizio) scegliArgomento(chips.find((c) => c.dataset.id === servizio));

  // Turnstile on-demand al primo focus nel form
  let widgetId;
  const sigillo = radice.querySelector("[data-sigillo]");
  const attivaTurnstile = () => {
    caricaTurnstile(form, (id) => {
      widgetId = id;
    });
    if (sigillo) {
      sigillo.dataset.attivo = "si";
      const testoSigillo = sigillo.querySelector("[data-sigillo-testo]");
      if (testoSigillo && sigillo.dataset.testoAttivo) {
        testoSigillo.textContent = sigillo.dataset.testoAttivo;
      }
    }
  };
  form.addEventListener("focusin", attivaTurnstile, { once: true });

  const suSubmit = (e) => {
    e.preventDefault();
    void inviaModulo(form, {
      lingua,
      resetTurnstile: () => {
        if (widgetId && win.turnstile?.reset) win.turnstile.reset(widgetId);
      },
    });
  };
  const suInput = (e) => {
    const target = e.target;
    const nomeCampo = target?.getAttribute?.("name");
    if (nomeCampo === "messaggio") aggiornaContatore(form);
    if (
      (nomeCampo === "nome" || nomeCampo === "email" || nomeCampo === "messaggio") &&
      target.getAttribute("aria-invalid") === "true"
    ) {
      impostaErroreCampo(form, nomeCampo, false, lingua);
    }
  };
  form.addEventListener("submit", suSubmit);
  form.addEventListener("input", suInput);

  // Copia indirizzo email
  const btnCopia = radice.querySelector("[data-copia]");
  const statoCopia = radice.querySelector("[data-copia-stato]");
  const suCopia = async () => {
    if (!btnCopia) return;
    try {
      await navigator.clipboard.writeText(btnCopia.dataset.copia ?? "");
      if (statoCopia) statoCopia.textContent = btnCopia.dataset.copiato ?? "";
      const originale = btnCopia.textContent;
      btnCopia.textContent = btnCopia.dataset.copiato ?? originale;
      setTimeout(() => {
        btnCopia.textContent = originale;
      }, 2400);
    } catch {}
  };
  btnCopia?.addEventListener("click", suCopia);

  return () => {
    form.removeEventListener("submit", suSubmit);
    form.removeEventListener("input", suInput);
    btnCopia?.removeEventListener("click", suCopia);
  };
}
