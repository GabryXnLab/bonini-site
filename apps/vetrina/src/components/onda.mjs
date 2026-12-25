// Il bordo vivo dei pannelli: una fila di molle che si increspa al passaggio del puntatore, e il gesto per chiudere.
// Disegna solo mentre il pannello è aperto o si sta chiudendo; con il moto ridotto disegna una volta e resta fermo.
const N = 22;
export const SPESSORE = 130; // px della fascia in cui il bordo si muove
const RIPOSO = 66;

/** Un passo delle molle: s = scostamenti, v = velocità (px, px/s). Puro, provato in test/onda.test.mjs. */
export function molle(s, v, dt) {
  const f = s.map((x, i) => 520 * ((s[i - 1] ?? x) + (s[i + 1] ?? x) - 2 * x) - 26 * x - 3.4 * v[i]);
  for (let i = 0; i < s.length; i++) {
    v[i] += f[i] * dt;
    s[i] = Math.max(-RIPOSO + 6, Math.min(SPESSORE - RIPOSO - 4, s[i] + v[i] * dt));
  }
}

/** Posizione del bordo (0 = fuori, SPESSORE = dentro) lungo il lato, con le onde lente sempre presenti. */
export const profilo = (s, t, fase = 0) =>
  s.map((x, i) => RIPOSO + x + 11 * Math.sin(i * 0.62 + t * 0.55 + fase) + 6 * Math.sin(i * 1.37 - t * 0.83 + fase * 2) + 3 * Math.sin(i * 2.6 + t * 1.3));

function traccia(p, lung, orizzontale, chiuso) {
  const passo = lung / (p.length - 1);
  const c = (i, x = p[i]) => (orizzontale ? `${(i * passo).toFixed(1)} ${x.toFixed(1)}` : `${x.toFixed(1)} ${(i * passo).toFixed(1)}`);
  let d = `M${c(0)}`;
  for (let i = 1; i < p.length - 1; i++) {
    d += `Q${c(i)} ${c(i + 0.5, (p[i] + p[i + 1]) / 2)}`;
  }
  d += `L${c(p.length - 1)}`;
  if (!chiuso) return d;
  return orizzontale ? `${d}V${SPESSORE}H0Z` : `${d}H${SPESSORE}V0Z`;
}

export function creaOnda(pannello, { chiudi, win = globalThis.window } = {}) {
  const svg = pannello.querySelector("[data-onda]");
  if (!svg || !win?.requestAnimationFrame) return { apri() {}, chiudi() {}, distruggi() {} };
  const [alone, massa, buio, filo] = ["alone", "massa", "buio", "filo"].map((n) => svg.querySelector(`[data-onda-${n}]`));
  const stretto = win.matchMedia("(max-width: 760px), (max-height: 480px)");
  const fermo = win.matchMedia("(prefers-reduced-motion: reduce)");
  const s = Array(N).fill(0);
  const v = Array(N).fill(0);
  let giro = 0;
  let prima = 0;
  let aperto = false;
  let finoA = 0;
  let lung = 1;
  let ultimo = null;

  const misura = () => {
    const o = stretto.matches;
    lung = o ? pannello.clientWidth : pannello.clientHeight;
    svg.setAttribute("viewBox", o ? `0 0 ${lung} ${SPESSORE}` : `0 0 ${SPESSORE} ${lung}`);
  };
  const disegna = (t) => {
    const o = stretto.matches;
    const p = profilo(s, t);
    const pieno = traccia(p, lung, o, true);
    massa.setAttribute("d", pieno);
    buio.setAttribute("d", pieno);
    filo.setAttribute("d", traccia(p, lung, o, false));
    alone.setAttribute("d", traccia(profilo(s.map((x) => x * 1.35 - 17), t, 0.7), lung, o, true));
  };
  const passo = (ora) => {
    const dt = Math.min(0.034, (ora - prima) / 1000 || 0.016);
    prima = ora;
    molle(s, v, dt / 2);
    molle(s, v, dt / 2);
    disegna(ora / 1000);
    giro = aperto || ora < finoA ? win.requestAnimationFrame(passo) : 0;
  };
  const parti = () => {
    misura();
    if (fermo.matches) return disegna(0);
    prima = win.performance.now();
    if (!giro) giro = win.requestAnimationFrame(passo);
  };
  const spingi = (dove, forza, ampiezza = 1.7) => {
    for (let i = 0; i < N; i++) v[i] += forza * Math.exp(-(((i - dove * (N - 1)) / ampiezza) ** 2));
  };

  // il puntatore smuove l'acqua se passa vicino al bordo
  const suMuovi = (e) => {
    if (!aperto || fermo.matches) return;
    const o = stretto.matches;
    const r = svg.getBoundingClientRect();
    const [q, u] = o ? [e.clientY - r.top - RIPOSO, (e.clientX - r.left) / r.width] : [e.clientX - r.left - RIPOSO, (e.clientY - r.top) / r.height];
    const ora = e.timeStamp;
    if (ultimo && ora > ultimo.ora) {
      const dt = Math.max(8, ora - ultimo.ora) / 1000;
      const vicino = Math.exp(-((q / 85) ** 2));
      const contro = (q - ultimo.q) / dt;
      const lungo = ((u - ultimo.u) * lung) / dt;
      if (vicino > 0.02) spingi(u, vicino * Math.max(-420, Math.min(420, contro * 0.35 + Math.abs(lungo) * 0.12 * (q > 0 ? -1 : 1))));
    }
    ultimo = { ora, q, u };
  };

  // gesto: si afferra il bordo (o, sul telefono, la testata) e si spinge via il pannello
  let presa = null;
  const suPresa = (e) => {
    if (!aperto || e.button > 0 || e.target.closest?.("a, button")) return;
    if (!e.target.closest?.("[data-presa]")) return;
    presa = { x: e.clientX, y: e.clientY, ora: e.timeStamp, id: e.pointerId };
    e.target.setPointerCapture?.(e.pointerId);
    pannello.setAttribute("data-tirato", "");
  };
  const suTira = (e) => {
    if (!presa || e.pointerId !== presa.id) return;
    const d = Math.max(0, stretto.matches ? e.clientY - presa.y : e.clientX - presa.x);
    presa.d = d;
    pannello.style.setProperty("--tira", `${d}px`);
  };
  const suLascia = (e) => {
    if (!presa || e.pointerId !== presa.id) return;
    const d = presa.d ?? 0;
    const svelto = d / Math.max(1, e.timeStamp - presa.ora) > 0.6 && d > 40;
    presa = null;
    pannello.removeAttribute("data-tirato");
    pannello.style.removeProperty("--tira");
    if (e.type === "pointerup" && (d > 130 || svelto)) chiudi?.();
    else spingi(0.5, -260, 5);
  };

  // sul telefono si spinge via anche dal contenuto, se è già in cima; con gli eventi touch perché quelli del puntatore
  // si interrompono appena il browser crede che si voglia scorrere
  const corpo = pannello.querySelector(".pannello-corpo");
  let dito = null;
  const suDito = (e) => { dito = aperto && stretto.matches && e.touches.length === 1 && corpo.scrollTop <= 0 ? e.touches[0] : null; };
  const suDitoMuove = (e) => {
    const t = e.touches[0];
    if (dito && !presa) {
      const giu = t.clientY - dito.clientY, lato = Math.abs(t.clientX - dito.clientX);
      if (e.touches.length > 1 || giu < 0 || lato > Math.abs(giu)) { dito = null; return; }
      if (!giu || !e.cancelable) return;
      presa = { x: dito.clientX, y: dito.clientY, ora: e.timeStamp, id: "dito" };
      pannello.setAttribute("data-tirato", "");
    }
    if (presa?.id !== "dito") return;
    e.preventDefault();
    suTira({ pointerId: "dito", clientX: t.clientX, clientY: t.clientY });
  };
  const suDitoLascia = (e) => { dito = null; suLascia({ pointerId: "dito", timeStamp: e.timeStamp, type: e.type === "touchend" ? "pointerup" : "pointercancel" }); };

  const suRidimensiona = () => { if (aperto) parti(); };
  const ascolti = [[win, "pointermove", suMuovi], [win, "resize", suRidimensiona], [pannello, "pointerdown", suPresa], [pannello, "pointermove", suTira], [pannello, "pointerup", suLascia], [pannello, "pointercancel", suLascia]];
  if (corpo) ascolti.push([corpo, "touchstart", suDito], [corpo, "touchmove", suDitoMuove], [corpo, "touchend", suDitoLascia], [corpo, "touchcancel", suDitoLascia]);
  for (const [n, tipo, fn] of ascolti) n.addEventListener(tipo, fn, { passive: fn !== suDitoMuove });

  return {
    apri() {
      aperto = true;
      ultimo = null;
      // il fronte arriva in ritardo ai lati e scavalca il punto di riposo al centro, come un'onda che si distende
      for (let i = 0; i < N; i++) { const k = i / (N - 1); s[i] = 58 * Math.cos((k - 0.42) * 5); v[i] = -430 * Math.exp(-(((k - 0.42) / 0.3) ** 2)); }
      parti();
    },
    chiudi() {
      aperto = false;
      finoA = win.performance.now() + 900;
      spingi(0.45, 520, 6);
    },
    distruggi() {
      aperto = false;
      if (giro) win.cancelAnimationFrame(giro);
      for (const [n, tipo, fn] of ascolti) n.removeEventListener(tipo, fn);
    },
  };
}
