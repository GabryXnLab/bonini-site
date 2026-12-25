// Controllore dei pannelli per tutte le cinque aree: zero dipendenze, niente three.
// Gestisce skene-apri / skene-chiudi, Esc, chiusura, focus trap, stato statico e caricamento lazy dei moduli d'area.

import { creaOnda } from "./onda.mjs";

export const AREE = ["prodotti", "insight", "infrastruttura", "cv", "contatti"];

const PRODOTTI_IDS = new Set([
  "kagami",
  "build-kit",
  "turncost",
  "techne-bench",
  "tinydecider",
  "ludus-ps5",
]);

const MACCHINE_IDS = new Set([
  "server-cloud",
  "postazione-casa",
  "router-casa",
  "rete-mesh",
]);

const SELETTORE_FOCUS =
  'a[href], button:not([disabled]):not([hidden]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Mappa hotspot id o URL apre in { area, dettaglio }. */
export function risolviArea(id = "", apre = "") {
  const chiave = String(id || "").trim();
  const url = String(apre || "").trim();

  if (PRODOTTI_IDS.has(chiave)) return { area: "prodotti", dettaglio: chiave };
  if (chiave === "prodotti" || chiave === "prodotti-forma") return { area: "prodotti", dettaglio: null };
  if (chiave === "insight" || chiave === "metodo") return { area: "insight", dettaglio: null };
  if (MACCHINE_IDS.has(chiave)) return { area: "infrastruttura", dettaglio: chiave };
  if (chiave === "infrastruttura") return { area: "infrastruttura", dettaglio: null };
  if (chiave === "cv") return { area: "cv", dettaglio: null };
  if (chiave === "contatti") return { area: "contatti", dettaglio: null };

  const hashMatch = url.match(/#([a-z0-9-]+)$/i);
  if (hashMatch) {
    const h = hashMatch[1];
    if (AREE.includes(h)) return { area: h, dettaglio: null };
  }
  if (/\/open-source\/?$/.test(url)) return { area: "prodotti", dettaglio: null };
  if (/\/insight\/?/.test(url)) return { area: "insight", dettaglio: null };
  if (/\/infrastruttura\/?$/.test(url)) return { area: "infrastruttura", dettaglio: null };
  if (/\/cv\/?$/.test(url)) return { area: "cv", dettaglio: null };
  if (/\/contatti\/?$/.test(url)) return { area: "contatti", dettaglio: null };

  return null;
}

export function collegaPannello(radice = document, opzioni = {}) {
  const scena = radice.querySelector("skene-scena");
  if (!scena) return null;

  const pannelli = new Map();
  for (const area of AREE) {
    const el = radice.getElementById(area);
    if (el) pannelli.set(area, el);
  }
  if (!pannelli.size) return null;

  const velo = scena.querySelector("[data-velo-pannello]");
  const inizializzati = new Set();
  const onde = new Map();
  let areaCorrente = null;
  let chiudendo = false;
  let attivo = false;
  let precedente = null;

  const win = radice.defaultView ?? (typeof window !== "undefined" ? window : null);

  // «Indietro» chiude il pannello: aprirlo aggiunge una voce alla cronologia (#area), chiuderlo in altro modo la toglie.
  const storia = win?.history?.pushState ? win.history : null;
  let tornando = false; // history.back() è asincrono: finché non arriva popstate non si scrive nulla
  const nostra = () => Boolean(storia?.state?.pannello);
  const segna = (area) => {
    if (!storia || tornando) return;
    if (nostra()) { if (storia.state.pannello !== area) storia.replaceState({ pannello: area }, "", `#${area}`); return; }
    if (win.location.hash === `#${area}`) return; // arrivato da un link con l'ancora: «indietro» riporta da dove veniva
    storia.scrollRestoration = "manual"; // tornando qui la scena resta alla quota raggiunta
    storia.pushState({ pannello: area }, "", `#${area}`);
    storia.scrollRestoration = "auto";
  };
  const togli = (resta) => {
    if (!storia || tornando) return;
    if (nostra() && !resta) { tornando = true; storia.back(); }
    else if (nostra() || AREE.includes(win.location.hash.slice(1))) storia.replaceState(null, "", win.location.pathname + win.location.search);
  };
  const suStoria = (ev) => {
    const area = ev.state?.pannello ?? win.location.hash.slice(1);
    if (!ev.state?.pannello) storia.scrollRestoration = "auto";
    if (tornando) {
      tornando = false;
      if (areaCorrente) segna(areaCorrente); // riaperto mentre si tornava
      else togli(true); // la voce di partenza può avere l'ancora di un'altra area
    } else if (AREE.includes(area)) apri(area, null, "", false);
    else if (areaCorrente) chiudi({ cronologia: null });
  };

  const abilitaModalitaPannello = () => {
    if (attivo || scena.getAttribute("data-livello") === "statico") return;
    attivo = true;
    scena.setAttribute("data-pannello-pronto", "");
    for (const [area, el] of pannelli) {
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      el.setAttribute("aria-labelledby", `${area}-titolo`);
      el.setAttribute("tabindex", "-1");
      if (areaCorrente !== area) el.inert = true;
      const btn = el.querySelector("[data-chiudi-pannello]");
      if (btn) btn.hidden = false;
    }
  };

  const disabilitaModalitaPannello = () => {
    if (areaCorrente) chiudi({ daEventoSkene: true, ripristinaFocus: false, cronologia: "resta" });
    attivo = false;
    scena.removeAttribute("data-pannello-pronto");
    scena.removeAttribute("data-pannello-aperto");
    for (const el of pannelli.values()) {
      el.removeAttribute("role");
      el.removeAttribute("aria-modal");
      el.removeAttribute("aria-labelledby");
      el.removeAttribute("tabindex");
      el.removeAttribute("data-aperto");
      el.inert = false;
      const btn = el.querySelector("[data-chiudi-pannello]");
      if (btn) btn.hidden = true;
    }
  };

  const evidenziaElemento = (pannello, dettaglio) => {
    let trovato = null;
    for (const el of pannello.querySelectorAll("[data-prodotto-id], [data-macchina-id]")) {
      const idEl = el.getAttribute("data-prodotto-id") ?? el.getAttribute("data-macchina-id");
      const corrisponde = Boolean(dettaglio && idEl === dettaglio);
      if (corrisponde) {
        el.setAttribute("data-selezionato", "");
        trovato = el;
      } else {
        el.removeAttribute("data-selezionato");
      }
    }
    if (trovato) {
      trovato.scrollIntoView?.({ block: "start", behavior: "instant" });
    } else {
      const corpo = pannello.querySelector(".pannello-corpo");
      if (corpo) corpo.scrollTop = 0;
    }
  };

  const attivaModuloArea = (area, pannello) => {
    opzioni.onApri?.(area, pannello);
    if (inizializzati.has(area)) return;
    inizializzati.add(area);
    if (area === "prodotti") {
      import("./tavole-vive.mjs").then((m) => m.avviaTavole?.(pannello)).catch(() => {});
    } else if (area === "insight") {
      import("./diagrammi.mjs").then((m) => m.avviaDiagrammi?.(pannello)).catch(() => {});
    } else if (area === "infrastruttura") {
      import("./vivo.mjs")
        .then((m) => {
          const box = pannello.querySelector("[data-vivo-contenitore]");
          if (box) m.collegaVivo?.(box);
        })
        .catch(() => {});
    } else if (area === "contatti") {
      import("./contatti.mjs").then((m) => m.collegaContatti?.(pannello)).catch(() => {});
    } else if (area === "cv") {
      const stampa = pannello.querySelector("[data-stampa-cv]");
      if (stampa) {
        stampa.hidden = false;
        stampa.addEventListener("click", () => win?.print?.());
      }
    }
  };

  const apri = (idOArea = "prodotti", origine = null, apreUrl = "", cronologia = true) => {
    const risolto = risolviArea(idOArea, apreUrl);
    if (!risolto || !pannelli.has(risolto.area)) return false;
    if (!attivo) abilitaModalitaPannello();
    if (!attivo) return false;

    const { area, dettaglio } = risolto;
    const pannello = pannelli.get(area);

    if (!areaCorrente) {
      const attivoCorrente = radice.activeElement;
      precedente =
        origine ??
        (attivoCorrente && attivoCorrente !== radice.body ? attivoCorrente : null);
    } else if (areaCorrente !== area) {
      const prec = pannelli.get(areaCorrente);
      if (prec) {
        prec.removeAttribute("data-aperto");
        prec.inert = true;
        onde.get(areaCorrente)?.chiudi();
        for (const s of prec.querySelectorAll("[data-selezionato]")) {
          s.removeAttribute("data-selezionato");
        }
      }
    }

    areaCorrente = area;
    if (cronologia) segna(area);
    pannello.inert = false;
    pannello.setAttribute("data-aperto", "");
    scena.setAttribute("data-pannello-aperto", area);
    scena.fermaScorrimento?.(true);
    if (!onde.has(area)) onde.set(area, creaOnda(pannello, { chiudi: () => chiudi(), win }));
    onde.get(area).apri();
    evidenziaElemento(pannello, dettaglio);
    attivaModuloArea(area, pannello);

    const chiudiBtn = pannello.querySelector("[data-chiudi-pannello]");
    (chiudiBtn && !chiudiBtn.hidden ? chiudiBtn : pannello).focus?.({ preventScroll: true });
    return true;
  };

  const chiudi = ({ daEventoSkene = false, ripristinaFocus = true, cronologia = "togli" } = {}) => {
    if (!areaCorrente || chiudendo) return;
    chiudendo = true;
    const areaChiusa = areaCorrente;
    const pannello = pannelli.get(areaChiusa);
    areaCorrente = null;
    if (cronologia) togli(cronologia === "resta");
    if (pannello) {
      pannello.removeAttribute("data-aperto");
      pannello.inert = true;
      onde.get(areaChiusa)?.chiudi();
      for (const s of pannello.querySelectorAll("[data-selezionato]")) {
        s.removeAttribute("data-selezionato");
      }
    }
    scena.removeAttribute("data-pannello-aperto");
    scena.fermaScorrimento?.(false);
    if (!daEventoSkene && scena.hasAttribute("data-hotspot")) {
      scena.removeAttribute("data-hotspot");
      scena.dispatchEvent(new CustomEvent("skene-chiudi"));
    }
    if (ripristinaFocus) {
      const linkNav = scena.querySelector(`nav.vista-rapida a[href="#${areaChiusa}"]`);
      const bersaglio = precedente?.isConnected ? precedente : linkNav;
      bersaglio?.focus?.();
    }
    precedente = null;
    chiudendo = false;
  };

  if (scena.getAttribute("data-livello") !== "statico") {
    abilitaModalitaPannello();
  }

  let osservatore = null;
  if (typeof MutationObserver !== "undefined") {
    osservatore = new MutationObserver(() => {
      if (scena.getAttribute("data-livello") === "statico") disabilitaModalitaPannello();
      else if (!attivo) abilitaModalitaPannello();
    });
    osservatore.observe(scena, { attributes: true, attributeFilter: ["data-livello"] });
  }

  const suSkeneApri = (ev) => {
    if (ev.defaultPrevented) return;
    const id = ev.detail?.id;
    const apre = ev.detail?.apre;
    const risolto = risolviArea(id, apre);
    if (!risolto || !pannelli.has(risolto.area)) return;
    ev.preventDefault();
    if (scena.getAttribute("data-livello") === "statico") {
      pannelli.get(risolto.area).scrollIntoView?.({ behavior: "smooth" });
    } else {
      apri(id, null, apre);
    }
  };

  const suSkeneChiudi = () => {
    if (areaCorrente) chiudi({ daEventoSkene: true });
  };

  const selettoreTrigger = AREE.map((a) => `a[href="#${a}"]`).join(", ") + ", [data-apri-prodotti], [data-apri-area]";

  const suClickScena = (ev) => {
    const target = ev.target;
    if (!target || typeof target.closest !== "function") return;
    const trigger = target.closest(selettoreTrigger);
    if (trigger && attivo && scena.getAttribute("data-livello") !== "statico") {
      const areaAttr =
        trigger.getAttribute("data-apri-area") ??
        (trigger.hasAttribute("data-apri-prodotti") ? "prodotti" : null) ??
        trigger.getAttribute("href")?.slice(1);
      if (areaAttr && pannelli.has(areaAttr)) {
        ev.preventDefault();
        apri(areaAttr, trigger);
        return;
      }
    }
    const altroAnchor = target.closest('a[href^="#"]');
    if (altroAnchor && areaCorrente) {
      const correnteEl = pannelli.get(areaCorrente);
      if (!correnteEl?.contains(altroAnchor)) chiudi({ ripristinaFocus: false, cronologia: "resta" });
    }
  };

  const suKeydown = (ev) => {
    if (!areaCorrente) return;
    const pannello = pannelli.get(areaCorrente);
    if (!pannello) return;
    if (ev.key === "Escape") {
      ev.preventDefault();
      chiudi();
      return;
    }
    if (ev.key !== "Tab") return;
    const focalizzabili = [...pannello.querySelectorAll(SELETTORE_FOCUS)].filter(
      (el) => !el.closest("[hidden]") && !el.closest(".campo-esca") && el.offsetParent !== null
    );
    if (!focalizzabili.length) return;
    const primo = focalizzabili[0];
    const ultimo = focalizzabili[focalizzabili.length - 1];
    if (ev.shiftKey && radice.activeElement === primo) {
      ev.preventDefault();
      ultimo.focus();
    } else if (!ev.shiftKey && radice.activeElement === ultimo) {
      ev.preventDefault();
      primo.focus();
    }
  };

  const gestoriChiudi = [];
  for (const el of pannelli.values()) {
    const btn = el.querySelector("[data-chiudi-pannello]");
    if (btn) {
      const fn = () => chiudi();
      btn.addEventListener("click", fn);
      gestoriChiudi.push([btn, fn]);
    }
  }
  const suVelo = () => chiudi();
  // rotella fuori dal pannello aperto (scena, velo, testata): scorre il pannello, la discesa resta ferma (S4)
  const suRotella = (ev) => {
    const corpo = areaCorrente && pannelli.get(areaCorrente)?.querySelector(".pannello-corpo");
    if (!corpo || corpo.contains?.(ev.target)) return;
    const unita = ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? corpo.clientHeight || 0 : 1;
    corpo.scrollTop += ev.deltaY * unita;
  };
  velo?.addEventListener("click", suVelo);

  scena.addEventListener("skene-apri", suSkeneApri);
  scena.addEventListener("skene-chiudi", suSkeneChiudi);
  scena.addEventListener("click", suClickScena);
  scena.addEventListener("wheel", suRotella, { passive: true });
  radice.addEventListener("keydown", suKeydown);
  if (storia) win.addEventListener("popstate", suStoria);

  const hash = win?.location?.hash?.slice(1) ?? "";
  if (attivo && AREE.includes(hash) && pannelli.has(hash)) {
    apri(hash);
  }

  return {
    apri,
    chiudi,
    areaAperta: () => areaCorrente,
    distruggi: () => {
      osservatore?.disconnect();
      for (const o of onde.values()) o.distruggi();
      scena.removeEventListener("skene-apri", suSkeneApri);
      scena.removeEventListener("skene-chiudi", suSkeneChiudi);
      scena.removeEventListener("click", suClickScena);
      scena.removeEventListener("wheel", suRotella);
      radice.removeEventListener("keydown", suKeydown);
      if (storia) win.removeEventListener("popstate", suStoria);
      velo?.removeEventListener("click", suVelo);
      for (const [btn, fn] of gestoriChiudi) btn.removeEventListener("click", fn);
    },
  };
}
