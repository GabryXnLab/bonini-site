// Prova dell'interfaccia su un telefono emulato (banco GPU, solo DOM: non aspetta la scena). Parte «prova» di `verifica mobile`
// (mobile.parti in verifica.config.json), dalla radice del sito; esce 1 con l'elenco dei difetti.
//   node ~/repos/skene/packages/verifica/src/cli.mjs mobile --parte prova:home|pannelli|gesti|statica|pagine|pagine2 --uscita <dir>
//     [--vista 390x844 --base http://127.0.0.1:4330]
//   --rosso <controllo>   inietta il difetto: la prova DEVE uscire 1 su quel controllo (esce 3 se non se ne accorge; 4 = pagina non pronta in tempo, da rilanciare)
// Controlli: larghezza, bersagli, testo, coperti, tabella (home, pannelli, pagine); dietro (pannelli: nulla del racconto o dei
// comandi si vede sotto un foglio aperto); indietro, esc, trascina, rapida (gesti); fondo, nomi (statica: moto ridotto).
// Bersagli: esclusi i link in linea dentro una frase (eccezione «inline» di WCAG 2.5.8); sono contati nel rapporto.

const AREE = ["prodotti", "insight", "infrastruttura", "cv", "contatti"];
const PAGINE = ["open-source", "insight", "insight/iris", "infrastruttura", "cv", "contatti", "privacy", "ora", "come-e-fatto"];

const stile = (css) => `addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ${JSON.stringify(css)}; document.head.append(s); });`;
const ferma = (tipi, se = "true") => `for (const t of ${JSON.stringify(tipi)}) addEventListener(t, (e) => { if (${se}) e.stopImmediatePropagation(); }, true);`;
const ROSSI = {
  larghezza: stile("h1, h2 { width: 130vw !important; max-width: none !important; }"),
  bersagli: stile("a, button { min-height: 0 !important; height: 20px !important; }"),
  testo: stile("p, a, span { font-size: 14px !important; }"),
  coperti: stile(".sagola li { top: 50% !important; } .rotta li, .foglio-piede a { margin-right: -200px; } .foglio-chiudi { visibility: hidden; } .foglio-testa { height: 100% !important; pointer-events: auto !important; }"),
  indietro: "history.pushState = () => {};",
  esc: ferma(["keydown"], 'e.key === "Escape"'),
  trascina: ferma(["touchmove", "pointermove"]),
  rapida: stile("nav.vista-rapida::after { opacity: 0 !important; }"),
  dietro: stile("skene-scena[data-pannello-aperto] .racconto, .etichetta-lume { opacity: 1 !important; }"),
  tabella: stile(".insight-corpo :is(th, td) { padding-right: 3rem !important; }"),
  fondo: stile(".barra-superiore::before { background: none !important; }"),
  nomi: stile(".sagola .organismo-nome { position: absolute !important; right: 100%; }"),
};
/** Gira nella pagina: difetti di geometria di ciò che è aperto (il pannello, se c'è, altrimenti il documento). */
function esamina() {
  const W = innerWidth, H = innerHeight, difetti = [];
  const radice = document.querySelector("[data-aperto]") ?? document.body;
  const vede = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && !e.closest(".campo-esca, .salta, .salta-contenuto, .racconto") && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
  const nome = (e) => `«${(e.getAttribute("aria-label") ?? e.textContent).trim().replace(/\s+/g, " ").slice(0, 30)}» ${e.tagName.toLowerCase()}.${e.getAttribute("class") ?? ""}`;
  const scorre = (e) => { for (let p = e.parentElement; p && p !== radice; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth && !p.matches(".pannello-corpo")) return true; return false; };

  // con overflow-x: clip il documento non si allarga mai: si guarda anche chi esce dal bordo
  if (document.documentElement.scrollWidth !== W) difetti.push(["larghezza", `documento ${document.documentElement.scrollWidth} px, finestra ${W}`]);
  for (const e of radice.querySelectorAll("h1, h2, h3, h4, p, a, button, input, textarea, dt, dd, li, img, figcaption")) {
    if (!vede(e) || e.closest("svg, [aria-hidden=true]") || scorre(e)) continue;
    const r = e.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) difetti.push(["larghezza", `${nome(e)} da ${Math.round(r.left)} a ${Math.round(r.right)}`]);
  }

  // una tabella che scorre di lato senza dirlo taglia l'ultima colonna
  for (const e of radice.querySelectorAll("table")) if (vede(e) && e.scrollWidth > e.clientWidth + 1) difetti.push(["tabella", `larga ${e.scrollWidth} px in ${e.clientWidth}`]);
  if (radice !== document.body) for (const e of document.querySelectorAll(".racconto :is(a, button), .barra-superiore a, nav.vista-rapida a")) {
    const r = e.getBoundingClientRect();
    if (r.width > 1 && r.right > 0 && r.left < W && r.bottom > 0 && r.top < H && e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) difetti.push(["dietro", `${nome(e)} si vede con il pannello aperto`]);
  }

  let inFrase = 0;
  const bersagli = [...radice.querySelectorAll("a[href], button, input:not([type=hidden]), textarea, select")].filter(vede);
  for (const e of bersagli) {
    const r = e.getBoundingClientRect();
    if (r.width >= 43.5 && r.height >= 43.5) continue;
    const frase = getComputedStyle(e).display === "inline" && [...e.parentElement.childNodes].some((n) => n.nodeType === 3 && /\p{L}/u.test(n.data));
    if (frase) inFrase++; else difetti.push(["bersagli", `${nome(e)} ${Math.round(r.width)}x${Math.round(r.height)}`]);
  }
  for (const e of bersagli) {
    const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || y < 0 || x > W || y > H || getComputedStyle(e).pointerEvents === "none") continue;
    const sopra = document.elementFromPoint(x, y);
    if (sopra && !e.contains(sopra) && !sopra.contains(e) && !sopra.closest(".foglio-testa, .massa")) difetti.push(["coperti", `${nome(e)} coperto da ${nome(sopra)}`]);
  }
  const chiudi = document.querySelector("[data-aperto] [data-chiudi-pannello]");
  if (chiudi) { const r = chiudi.getBoundingClientRect(); if (!chiudi.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) difetti.push(["coperti", "«Chiudi» del pannello non si tocca"]); }

  const giro = document.createTreeWalker(radice, NodeFilter.SHOW_TEXT), visti = new Set();
  while (giro.nextNode()) {
    const e = giro.currentNode.parentElement;
    if (!giro.currentNode.data.trim() || visti.has(e) || e.closest("svg, script, style") || !vede(e)) continue;
    visti.add(e);
    const c = parseFloat(getComputedStyle(e).fontSize);
    if (c < 15.99) difetti.push(["testo", `${nome(e)} ${c} px`]);
  }
  return { difetti, inFrase, bersagli: bersagli.length };
}

export default async function prova({ p, width, height, base, sotto, rosso }) {
  if (rosso && !ROSSI[rosso]) { console.error(`--rosso: ${Object.keys(ROSSI).join(", ")}`); return 2; }
  const t0 = Date.now();
  const difetti = [], conta = { pagine: 0, bersagli: 0, inFrase: 0 };
  const ko = (controllo, dove, testo) => difetti.push({ controllo, dove, testo });
  // senza aspettare `load`: sotto carico la scena ci mette un minuto e qui non serve
  const vai = async (via, pronta) => {
    await p.invia("Page.navigate", { url: new URL(via, base).toString() });
    const u = new URL(via, base);
    for (const fine = Date.now() + 45000; ; await p.waitForTimeout(200)) {
      if (await p.evaluate(({ via, pronta }) => location.pathname + location.search === via && document.readyState !== "loading" && !!document.querySelector(pronta) && document.fonts.status === "loaded", { via: u.pathname + u.search, pronta }).catch(() => false)) break;
      if (Date.now() > fine) throw new Error(`${via}: non pronta in 45 s`);
    }
    await p.waitForTimeout(250);
  };
  const guarda = async (dove) => {
    const r = await p.evaluate(esamina);
    conta.pagine++; conta.bersagli += r.bersagli; conta.inFrase += r.inFrase;
    for (const [c, t] of r.difetti) ko(c, dove, t);
  };
  const HOME = "skene-scena[data-pannello-pronto]";
  const stato = () => p.evaluate(() => ({ aperto: document.querySelector("[data-aperto]")?.id ?? null, via: location.pathname, hash: location.hash, voci: history.length, fuoco: document.activeElement?.getAttribute("href") ?? document.activeElement?.tagName }));
  const centro = (sel) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const COMANDO = '.comandi-shell a[href="#cv"]';

  async function pagine(quali) {
    for (const via of quali) { await vai(`/it/${via}/`, ".foglio"); await guarda(`/it/${via}/`); }
  }
  const PARTI = {
    async home() {
      // il velo del caricamento nasconde la sagola: qui si guarda l'impianto a scena pronta
      await vai("/it/?banco=1&n=home", HOME);
      await p.evaluate(() => { const s = document.createElement("style"); s.textContent = "nav.vista-rapida { opacity: 1 !important; pointer-events: auto !important; }"; document.head.append(s); });
      await p.waitForTimeout(300);
      await guarda("home, apertura");
    },
    async pannelli() {
      await vai("/it/?banco=1&n=pannelli", HOME); // una pagina sola: ricaricarla per ogni area costa troppo
      for (const a of AREE) {
        await p.evaluate((a) => document.querySelector(`nav.vista-rapida a[href="#${a}"]`).click(), a);
        if ((await stato()).aperto !== a) { ko("indietro", `pannello ${a}`, "non si apre"); continue; }
        await p.waitForTimeout(1300);
        await guarda(`pannello ${a}`);
      }
    },
    async statica() {
      await p.invia("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
      await vai("/it/?banco=1&n=statica", 'skene-scena[data-livello="statico"]');
      await guarda("vista statica");
      const r = await p.evaluate(() => {
        const barra = document.querySelector(".barra-superiore"), b = getComputedStyle(barra, "::before");
        return {
          // pieno: parte da un colore senza trasparenza e arriva sotto i comandi
          fondo: /^linear-gradient\(rgb\(/.test(b.backgroundImage) && parseFloat(b.height) >= Math.max(...[...barra.querySelectorAll("a")].map((e) => e.getBoundingClientRect().bottom)),
          senzaNome: [...document.querySelectorAll(".sagola a")].filter((a) => { const q = a.getBoundingClientRect(), n = a.querySelector(".organismo-nome"), t = n.getBoundingClientRect(); return !n.checkVisibility({ opacityProperty: true }) || t.left < q.left - 1 || t.right > q.right + 1; }).map((a) => a.getAttribute("href")),
        };
      });
      if (!r.fondo) ko("fondo", "vista statica", "i comandi in alto non hanno un fondo pieno: il testo ci scorre dentro");
      if (r.senzaNome.length) ko("nomi", "vista statica", `icone senza il nome accanto: ${r.senzaNome.join(" ")}`);
    },
    pagine: () => pagine(PAGINE.slice(0, 5)),
    pagine2: () => pagine(PAGINE.slice(5)),
    async gesti() {
      await vai("/it/?banco=1&n=gesti", HOME);
      const apri = async () => { await p.tocca(...(await centro(COMANDO))); await p.waitForTimeout(1300); return stato(); };
      const esito = async (controllo, atteso, dettaglio = () => true) => {
        await p.waitForTimeout(900);
        const s = await stato();
        if (s.aperto || s.via !== "/it/" || s.hash || !dettaglio(s)) ko(controllo, "home", `${atteso}: ${JSON.stringify(s)}`);
      };
      const prima = (await stato()).voci;
      let s = await apri();
      if (s.aperto !== "cv") return ko("indietro", "home", `il comando CV non apre il pannello: ${JSON.stringify(s)}`);
      await p.invia("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await esito("esc", "Esc chiude, toglie l'ancora e rende il focus al comando", (q) => q.fuoco === "#cv");
      if ((await stato()).aperto) await p.evaluate(() => document.querySelector("[data-aperto] [data-chiudi-pannello]").click()), await p.waitForTimeout(900);
      // dal contenuto già in cima, poi dalla testata; un pannello scorso invece non si chiude
      for (const da of ["contenuto", "testata"]) {
        await apri();
        const y = da === "contenuto" ? height * 0.5 : (await centro("[data-aperto] .foglio-testa"))[1];
        await p.trascina([width * 0.3, y], [width * 0.3, Math.min(height - 4, y + 190)], { ms: 220 });
        await esito("trascina", `trascinare giù (${da}) chiude`);
        if ((await stato()).aperto) await p.evaluate(() => document.querySelector("[data-aperto] [data-chiudi-pannello]").click()), await p.waitForTimeout(900);
      }
      await apri();
      await p.evaluate(() => { document.querySelector("[data-aperto] .pannello-corpo").scrollTop = 300; });
      await p.trascina([width * 0.3, height * 0.5], [width * 0.3, height * 0.5 + 150], { ms: 220 });
      await p.waitForTimeout(600);
      if ((await stato()).aperto !== "cv") ko("trascina", "home", "scorrere verso l'alto a metà lettura chiude il pannello");
      else await p.evaluate(() => document.querySelector("[data-aperto] [data-chiudi-pannello]").click()), await p.waitForTimeout(900);
      // «indietro» per ultimo: se manca la voce si esce dalla pagina
      s = await apri();
      if (s.voci > prima + 1) ko("indietro", "home", `voci fantasma nella cronologia: da ${prima} a ${s.voci}`);
      await p.evaluate(() => { history.back(); });
      await esito("indietro", "«indietro» chiude il pannello e resta sulla pagina").catch((e) => ko("indietro", "home", e.message));
      if ((await stato().catch(() => ({}))).via !== "/it/") return;
      await p.tocca(...(await centro('.comandi-shell a[href="#vista-rapida"]')));
      await p.waitForTimeout(900);
      const r = await p.evaluate(() => { const n = document.querySelector("nav.vista-rapida"); return { ombra: +getComputedStyle(n, "::after").opacity, nomi: [...n.querySelectorAll(".organismo-nome")].map((e) => +getComputedStyle(e).opacity) }; });
      if (r.ombra < 0.9 || r.nomi.some((x) => x < 0.9)) ko("rapida", "home", `«Vista rapida» col dito: nomi e ombra accesi: ${JSON.stringify(r)}`);
    },
  };
  if (!PARTI[sotto]) { console.error(`--parte prova:${Object.keys(PARTI).join("|")}`); return 2; }

  const limite = setTimeout(() => { console.error("prova-mobile: oltre 58 s, interrotta (non provato)"); Promise.resolve(p.chiudi()).finally(() => process.exit(4)); }, 58000);
  try {
    // le tavole non servono alle misure (hanno larghezza e altezza scritte) e dal server di sviluppo una può costare 40 s
    await p.invia("Network.enable"); await p.invia("Network.setBlockedURLs", { urls: ["*/tavole/*"] });
    if (rosso) await p.invia("Page.addScriptToEvaluateOnNewDocument", { source: ROSSI[rosso] });
    await PARTI[sotto]();
  } finally { clearTimeout(limite); }
  for (const d of difetti.slice(0, rosso ? 4 : 60)) console.log(`KO  ${d.controllo}  ${d.dove}: ${d.testo}`);
  console.log(`prova-mobile ${sotto} ${width}x${height}${rosso ? ` rosso:${rosso}` : ""}: ${difetti.length} difetti; ${conta.pagine} viste, ${conta.bersagli} bersagli (${conta.inFrase} link in frase esclusi), ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  if (rosso && !difetti.some((d) => d.controllo === rosso)) { console.error(`il controllo ${rosso} non vede il suo difetto`); return 3; }
  return difetti.length ? 1 : 0;
}
