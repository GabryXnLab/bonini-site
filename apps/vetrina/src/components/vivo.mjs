// Caricamento e validazione leggera dei dati vivi (/api/v1/vivo.json) su schema packages/vivo/schema/istantanea.schema.json.
// Zero innerHTML su dati esterni; nessun campo inventato; zero chiamate al load iniziale se non richiesto.
import { TESTI } from "./testi.mjs";

const STATI_VALIDI = new Set(["operativo", "degradato", "interrotto", "sconosciuto"]);
const GIORNI90_RE = /^[odin]{90}$/;
const SVG_NS = "http://www.w3.org/2000/svg";
// Il compositore riscrive `stato` almeno una volta l'ora: oltre due ore il dato si dichiara vecchio.
export const SOGLIA_VECCHIO_MS = 2 * 3_600_000;

export function validaIstantanea(dati) {
  if (!dati || typeof dati !== "object") return false;
  const { stato, lento } = dati;
  if (!stato || typeof stato !== "object" || stato.v !== 1) return false;
  if (typeof stato.generato_il !== "string" || typeof stato.ritardo_min !== "number") return false;
  if (!Array.isArray(stato.gruppi) || !Array.isArray(stato.incidenti)) return false;

  for (const g of stato.gruppi) {
    if (!g || typeof g !== "object") return false;
    if (typeof g.id !== "string" || !STATI_VALIDI.has(g.stato)) return false;
    if (!g.nome || typeof g.nome.en !== "string" || typeof g.nome.it !== "string") return false;
    if (typeof g.totale !== "number" || (g.su !== null && typeof g.su !== "number")) return false;
    if (!g.disponibilita || typeof g.disponibilita !== "object") return false;
    if (!GIORNI90_RE.test(String(g.giorni90 ?? ""))) return false;
  }

  for (const inc of stato.incidenti) {
    if (!inc || typeof inc !== "object") return false;
    if (!inc.titolo || typeof inc.titolo.en !== "string" || typeof inc.titolo.it !== "string") return false;
    if (typeof inc.aperto_il !== "string" || typeof inc.chiuso_il !== "string") return false;
  }

  if (!lento || typeof lento !== "object" || lento.v !== 1) return false;
  if (!lento.attivita || !Array.isArray(lento.attivita.settimane)) return false;
  if (!Array.isArray(lento.ora)) return false;
  return true;
}

export function formattaPercentuale(valore) {
  if (valore === null || valore === undefined || Number.isNaN(Number(valore))) return "—";
  return `${valore}%`;
}

// Età di un istante rispetto a `ora`, in parole («12 minuti fa»); vuota se l'istante non si legge.
export function formattaEta(iso, ora, lingua = "en") {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const min = Math.max(0, Math.round((ora - t) / 60_000));
  const rtf = new Intl.RelativeTimeFormat(lingua, { numeric: "always" });
  if (min < 60) return rtf.format(-min, "minute");
  if (min < 48 * 60) return rtf.format(-Math.round(min / 60), "hour");
  return rtf.format(-Math.round(min / 1440), "day");
}

export function eVecchia(stato, ora) {
  const t = Date.parse(stato?.generato_il);
  return Number.isNaN(t) || ora - t > SOGLIA_VECCHIO_MS;
}

// Nessun gruppo con una lettura vera: la vista «sconosciuto» prende il posto dei numeri.
export function tuttiSconosciuti(stato) {
  return !stato.gruppi.some((g) => g.stato !== "sconosciuto");
}

// Riscrive il testo di ogni <time data-eta> con l'età rispetto a `ora` (l'istantanea del build arriva con la data).
export function aggiornaEta(radice, ora, lingua) {
  for (const t of radice.querySelectorAll?.("time[data-eta]") ?? []) {
    const eta = formattaEta(t.getAttribute("datetime"), ora, lingua);
    if (eta) t.textContent = eta;
  }
}

function tempo(doc, iso, ora, lingua) {
  const t = el(doc, "time", "vivo-eta", formattaEta(iso, ora, lingua));
  t.setAttribute("datetime", iso);
  t.setAttribute("title", formattaIstante(iso));
  t.setAttribute("data-eta", "");
  return t;
}

function el(doc, tag, classe, testo = null) {
  const nodo = doc.createElement(tag);
  if (classe) nodo.setAttribute("class", classe);
  if (testo !== null) nodo.textContent = String(testo);
  return nodo;
}

function formattaIstante(iso) {
  return String(iso || "").replace("T", " ").replace(":00Z", " UTC");
}

function costruisciPlancia(doc, dati, lingua, tagSottotitolo = "h4", ora = Date.now()) {
  const t = TESTI[lingua]?.infrastruttura ?? TESTI.en.infrastruttura;
  const radice = el(doc, "div", "vivo-contenuto");

  // 1. Intestazione freschezza: età di `stato` (generato_il) e finestra di ritardo
  const meta = el(doc, "div", "vivo-meta");
  const agg = el(doc, "span", "vivo-meta-voce", `${t.aggiornatoIl}: `);
  agg.append(tempo(doc, dati.stato.generato_il, ora, lingua));
  const rit = el(doc, "span", "vivo-meta-voce", `${t.ritardoMin}: ${dati.stato.ritardo_min} ${t.minuti}`);
  meta.append(agg, rit);
  radice.append(meta);
  if (eVecchia(dati.stato, ora)) radice.append(el(doc, "p", "vivo-avviso-vecchio", t.vecchio));

  // 2. Gruppi di servizio (stato, su/totale, 7g/30g/90g, striscia 90 giorni), o la vista «sconosciuto»
  const ignoto = tuttiSconosciuti(dati.stato);
  if (ignoto) {
    const box = el(doc, "div", "vivo-sconosciuto");
    box.append(el(doc, tagSottotitolo, "vivo-sottotitolo", t.sconosciutoTitolo), el(doc, "p", null, t.sconosciutoTesto));
    radice.append(box);
  }
  const gruppiLista = el(doc, "ul", "vivo-gruppi");
  for (const g of ignoto ? [] : dati.stato.gruppi) {
    const li = el(doc, "li", "vivo-gruppo");
    li.setAttribute("data-stato-gruppo", g.stato);

    const testa = el(doc, "div", "vivo-gruppo-testa");
    const titoloWrap = el(doc, "div", "vivo-gruppo-titolo");
    titoloWrap.append(el(doc, "strong", "vivo-gruppo-nome", g.nome[lingua] ?? g.nome.en));
    if (g.su !== null) {
      titoloWrap.append(el(doc, "span", "vivo-gruppo-conteggio", `${g.su}/${g.totale} ${t.nodiSu}`));
    }

    const badge = el(doc, "span", "vivo-badge", t.stati[g.stato] ?? g.stato);
    badge.setAttribute("data-stato", g.stato);
    testa.append(titoloWrap, badge);
    li.append(testa);

    const disp = el(doc, "dl", "vivo-disponibilita");
    for (const [k, label] of [["g7", t.giorni7], ["g30", t.giorni30], ["g90", t.giorni90]]) {
      const box = el(doc, "div", "vivo-disp-voce");
      box.append(el(doc, "dt", null, label), el(doc, "dd", null, formattaPercentuale(g.disponibilita[k])));
      disp.append(box);
    }
    li.append(disp);

    const strisciaWrap = el(doc, "div", "vivo-striscia-wrap");
    strisciaWrap.append(el(doc, "span", "vivo-striscia-etichetta", t.striscia90));
    const striscia = el(doc, "div", "vivo-striscia");
    striscia.setAttribute("role", "img");
    striscia.setAttribute(
      "aria-label",
      `${g.nome[lingua] ?? g.nome.en}: ${t.striscia90}, ${t.giorni90} ${formattaPercentuale(g.disponibilita.g90)}`
    );
    for (const c of g.giorni90) {
      const tacca = el(doc, "span", "vivo-tacca");
      tacca.setAttribute("data-g", c);
      striscia.append(tacca);
    }
    strisciaWrap.append(striscia);
    li.append(strisciaWrap);
    gruppiLista.append(li);
  }
  if (!ignoto) radice.append(gruppiLista);

  // 3. Attività settimanale (SVG puro senza librerie)
  const settimane = dati.lento.attivita.settimane;
  if (settimane.length > 0) {
    const campioni = settimane.slice(-26);
    const maxVal = Math.max(1, ...campioni.map((s) => s.contributi));
    const totale = settimane.reduce((acc, s) => acc + s.contributi, 0);

    const attBox = el(doc, "div", "vivo-attivita");
    const attTesta = el(doc, "div", "vivo-attivita-testa");
    const totaleEta = el(doc, "span", "vivo-attivita-totale", `${totale} ${t.totaleSettimane} · `);
    totaleEta.append(tempo(doc, dati.lento.generato_il, ora, lingua));
    attTesta.append(el(doc, tagSottotitolo, "vivo-sottotitolo", t.attivita), totaleEta);
    attBox.append(attTesta);

    const larg = campioni.length * 10;
    const alt = 44;
    const svg = doc.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "vivo-barre-svg");
    svg.setAttribute("viewBox", `0 0 ${larg} ${alt}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `${t.attivita}: ${totale} ${t.totaleSettimane}`);

    campioni.forEach((s, idx) => {
      const h = Math.max(3, Math.round((s.contributi / maxVal) * (alt - 6)));
      const rect = doc.createElementNS(SVG_NS, "rect");
      rect.setAttribute("class", "vivo-barra-sett");
      rect.setAttribute("x", String(idx * 10 + 1));
      rect.setAttribute("y", String(alt - h));
      rect.setAttribute("width", "7");
      rect.setAttribute("height", String(h));
      rect.setAttribute("rx", "2");
      svg.append(rect);
    });
    attBox.append(svg);

    const arco = el(
      doc,
      "p",
      "vivo-attivita-arco",
      `${campioni[0].settimana} → ${campioni[campioni.length - 1].settimana}`
    );
    attBox.append(arco);
    radice.append(attBox);
  }

  // 4. Incidenti chiusi
  const incBox = el(doc, "div", "vivo-incidenti");
  incBox.append(el(doc, tagSottotitolo, "vivo-sottotitolo", t.incidenti));
  if (dati.stato.incidenti.length === 0) {
    incBox.append(el(doc, "p", "vivo-vuoto", t.nessunIncidente));
  } else {
    const ul = el(doc, "ul", "vivo-incidenti-lista");
    for (const inc of dati.stato.incidenti) {
      const li = el(doc, "li", "vivo-incidente");
      li.append(
        el(doc, "span", "vivo-incidente-titolo", inc.titolo[lingua] ?? inc.titolo.en),
        el(doc, "span", "vivo-incidente-date", `${inc.aperto_il} → ${inc.chiuso_il}`)
      );
      ul.append(li);
    }
    incBox.append(ul);
  }
  radice.append(incBox);

  // 5. Note recenti (lento.ora)
  if (dati.lento.ora.length > 0) {
    const oraBox = el(doc, "div", "vivo-ora");
    oraBox.append(el(doc, tagSottotitolo, "vivo-sottotitolo", t.noteRecenti));
    const ul = el(doc, "ul", "vivo-ora-lista");
    for (const nota of dati.lento.ora) {
      const li = el(doc, "li", "vivo-ora-voce");
      li.append(
        el(doc, "span", "vivo-ora-data", nota.data),
        el(doc, "span", "vivo-ora-testo", nota.testo[lingua] ?? nota.testo.en)
      );
      ul.append(li);
    }
    oraBox.append(ul);
    radice.append(oraBox);
  }

  return radice;
}

export async function caricaVivo(contenitore, opzioni = {}) {
  if (!contenitore) return { stato: "errore" };
  const doc = contenitore.ownerDocument ?? document;
  const fetchFn = opzioni.fetchFn ?? globalThis.fetch;
  const lingua = opzioni.lingua ?? contenitore.getAttribute("data-lingua") ?? "en";
  const endpoint = opzioni.endpoint ?? contenitore.getAttribute("data-vivo-endpoint") ?? "/api/v1/vivo.json";
  const targetLive = contenitore.querySelector("[data-vivo-dinamico]") ?? contenitore;
  const ora = opzioni.ora ?? Date.now();
  // Senza API resta l'ultimo dato noto: l'istantanea del build (o l'ultima risposta), con la sua età.
  const ripiego = targetLive.firstElementChild ? "istantanea" : "statico";
  aggiornaEta(targetLive, ora, lingua);

  contenitore.setAttribute("data-vivo-stato", "caricamento");
  contenitore.setAttribute("aria-busy", "true");

  try {
    const res = await fetchFn(endpoint, { headers: { accept: "application/json" } });
    if (res.status === 404 || res.status === 503) {
      contenitore.setAttribute("data-vivo-stato", ripiego);
      contenitore.removeAttribute("aria-busy");
      return { stato: ripiego };
    }
    if (!res.ok) {
      contenitore.setAttribute("data-vivo-stato", "errore");
      contenitore.removeAttribute("aria-busy");
      return { stato: "errore", status: res.status };
    }
    const dati = await res.json();
    if (!validaIstantanea(dati)) {
      contenitore.setAttribute("data-vivo-stato", "errore");
      contenitore.removeAttribute("aria-busy");
      return { stato: "errore", motivo: "schema" };
    }

    const tagSotto = contenitore.getAttribute("data-vivo-sottotitolo") ?? "h4";
    targetLive.replaceChildren(costruisciPlancia(doc, dati, lingua, tagSotto, ora));
    const stato = tuttiSconosciuti(dati.stato) ? "sconosciuto" : "vivo";
    contenitore.setAttribute("data-vivo-stato", stato);
    if (eVecchia(dati.stato, ora)) contenitore.setAttribute("data-vivo-vecchio", "");
    else contenitore.removeAttribute("data-vivo-vecchio");
    contenitore.removeAttribute("aria-busy");
    return { stato, dati };
  } catch {
    contenitore.setAttribute("data-vivo-stato", "errore");
    contenitore.removeAttribute("aria-busy");
    return { stato: "errore", motivo: "rete" };
  }
}

export function collegaVivo(contenitore, opzioni = {}) {
  if (!contenitore) return () => {};
  const btnRiprova = contenitore.querySelector("[data-vivo-riprova]");
  const esegui = () => caricaVivo(contenitore, opzioni);
  btnRiprova?.addEventListener("click", esegui);
  void esegui();
  return () => btnRiprova?.removeEventListener("click", esegui);
}
