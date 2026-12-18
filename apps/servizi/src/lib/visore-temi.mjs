// Logica pura e controller interattivo del visore temi (/it/temi/, /en/themes/).

/**
 * Filtra gli ID dei temi appartenenti alla categoria data ("tutti" per tutti).
 * @param {Array<{ id: string, categoria: string }>} temi
 * @param {string} categoria
 */
export function filtraTemi(temi, categoria) {
  if (!categoria || categoria === "tutti") return temi.map((t) => t.id);
  return temi.filter((t) => t.categoria === categoria).map((t) => t.id);
}

/**
 * Calcola l'ID successivo o precedente in modo circolare all'interno degli ID visibili.
 * @param {string[]} idsVisibili
 * @param {string} corrente
 * @param {number} delta
 */
export function temaSuccessivo(idsVisibili, corrente, delta) {
  if (!idsVisibili.length) return corrente;
  const idx = Math.max(0, idsVisibili.indexOf(corrente));
  return idsVisibili[(idx + delta + idsVisibili.length) % idsVisibili.length];
}

/**
 * Risolve l'ID tema iniziale dato l'hash della URL (es. "#officina").
 * @param {string[]} ids
 * @param {string} hash
 */
export function risolviTemaIniziale(ids, hash) {
  const pulito = String(hash ?? "").replace(/^#/, "");
  return ids.includes(pulito) ? pulito : ids[0] ?? "";
}

/**
 * Compila la stringa di annuncio screen reader.
 * @param {string} template
 * @param {{ numero: string, nome: string, modoLabel: string, schermoLabel: string }} info
 */
export function formattaAnnuncio(template, { numero, nome, modoLabel, schermoLabel }) {
  return String(template ?? "")
    .replace("{tema}", `${numero} ${nome}`.trim())
    .replace("{modo}", String(modoLabel ?? "").toLowerCase())
    .replace("{schermo}", String(schermoLabel ?? "").toLowerCase());
}

/**
 * Collega gli eventi del visore temi sul DOM.
 * @param {ParentNode} [radice]
 */
export function collegaVisoreTemi(radice = document) {
  const vt = radice.querySelector("[data-visore-temi]");
  if (!vt) return () => {};

  const q = (sel, root = vt) => root.querySelector(sel);
  const qq = (sel, root = vt) => [...root.querySelectorAll(sel)];

  const carte = qq(".vt-card");
  const voci = carte.map((c) => ({
    id: c.dataset.id ?? "",
    categoria: c.closest("li")?.dataset.cat ?? "",
  }));
  const ids = voci.map((v) => v.id);
  const scena = q(".vt-scena");
  const posto = q(".vt-posto");
  const dlg = q("dialog");
  const lab = JSON.parse(vt.dataset.etichette ?? "{}");
  const piano = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: true };

  const stato = {
    tema: risolviTemaIniziale(ids, typeof location !== "undefined" ? location.hash : ""),
    modo: "chiaro",
    schermo: "desktop",
    cat: "tutti",
  };

  const visibili = () => filtraTemi(voci, stato.cat);

  const mostra = (animare, avvio = false) => {
    const c = carte[ids.indexOf(stato.tema)];
    if (!c) return;
    Object.assign(vt.dataset, {
      tema: stato.tema,
      modo: stato.modo,
      schermo: stato.schermo,
    });

    carte.forEach((x) => x.setAttribute("aria-pressed", String(x === c)));
    qq(".sito, .vt-scheda").forEach((el) => {
      el.hidden = el.dataset.id !== stato.tema;
    });

    qq("[data-az='cat'], [data-az='modo'], [data-az='schermo']").forEach((b) => {
      const k = b.dataset.az;
      b.setAttribute("aria-pressed", String(stato[k] === b.dataset.v));
    });

    const sitoAttivo = q(`.sito[data-id="${stato.tema}"]`);
    const dominioEl = q(".vt-dominio");
    const nomeEl = q(".vt-nome");
    const miPiaceEl = q("[data-mipiace]");
    const srEl = q(".vt-sr");

    if (dominioEl && sitoAttivo) dominioEl.textContent = sitoAttivo.dataset.dominio ?? "";
    if (nomeEl) nomeEl.textContent = `${c.dataset.numero} · ${c.dataset.nome}`;
    if (miPiaceEl && c.dataset.href) miPiaceEl.href = c.dataset.href;
    if (srEl) {
      srEl.textContent = formattaAnnuncio(vt.dataset.annuncio ?? "", {
        numero: c.dataset.numero ?? "",
        nome: c.dataset.nome ?? "",
        modoLabel: lab[stato.modo] ?? stato.modo,
        schermoLabel: lab[stato.schermo] ?? stato.schermo,
      });
    }

    if (!avvio && typeof history !== "undefined") {
      history.replaceState(null, "", `#${stato.tema}`);
    }

    if (animare && !piano.matches && sitoAttivo?.animate) {
      sitoAttivo.animate(
        [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    }
  };

  const passo = (delta) => {
    const v = visibili();
    if (!v.length) return;
    stato.tema = temaSuccessivo(v, stato.tema, delta);
    mostra(true);
  };

  const filtra = (cat) => {
    stato.cat = cat;
    carte.forEach((c) => {
      const li = c.closest("li");
      if (li) li.hidden = cat !== "tutti" && li.dataset.cat !== cat;
    });
    const v = visibili();
    const vuoto = q(".vt-vuoto");
    if (vuoto) vuoto.hidden = v.length > 0;
    if (v.length && !v.includes(stato.tema)) stato.tema = v[0];
    mostra(true);
  };

  const apri = () => {
    if (!dlg || !scena || dlg.open) return;
    dlg.append(scena);
    dlg.showModal();
  };

  const alterna = (k, a, b) => {
    stato[k] = stato[k] === a ? b : a;
    mostra(false);
  };

  const suClick = (e) => {
    const b = e.target?.closest?.("[data-az]");
    if (!b) return;
    const v = b.dataset.v ?? "";
    switch (b.dataset.az) {
      case "tema":
        stato.tema = b.dataset.id ?? stato.tema;
        mostra(true);
        if (
          dlg &&
          !dlg.open &&
          scena &&
          matchMedia("(max-width: 63.99rem)").matches &&
          scena.getBoundingClientRect().top < 0
        ) {
          scena.scrollIntoView({ block: "start", behavior: piano.matches ? "auto" : "smooth" });
        }
        break;
      case "prec":
        passo(-1);
        break;
      case "succ":
        passo(1);
        break;
      case "modo":
      case "schermo":
        stato[b.dataset.az] = v;
        mostra(false);
        break;
      case "cat":
        filtra(v);
        break;
      case "apri":
        apri();
        break;
      case "chiudi":
        dlg?.close();
        break;
    }
  };

  const suClose = () => {
    if (posto && scena) posto.append(scena);
  };

  const suKeydown = (e) => {
    const target = e.target;
    if (
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      !target ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) ||
      target.isContentEditable
    ) {
      return;
    }
    const k = e.key.toLowerCase();
    if (k === "arrowleft") passo(-1);
    else if (k === "arrowright") passo(1);
    else if (k === "t") alterna("schermo", "desktop", "telefono");
    else if (k === "s") alterna("modo", "chiaro", "scuro");
    else if (k === "f") {
      if (dlg?.open) dlg.close();
      else apri();
    } else return;
    e.preventDefault();
  };

  vt.addEventListener("click", suClick);
  dlg?.addEventListener("close", suClose);
  document.addEventListener("keydown", suKeydown);

  mostra(false, true);

  return () => {
    vt.removeEventListener("click", suClick);
    dlg?.removeEventListener("close", suClose);
    document.removeEventListener("keydown", suKeydown);
  };
}
