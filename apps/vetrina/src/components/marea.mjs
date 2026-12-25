// La striscia dei 90 giorni come linea di marea: alta = operativo, più bassa = degradato, bassa = interrotto, interrotta = sconosciuto.
export const MAREA = { W: 360, H: 44 };
const LIVELLO = { o: 9, d: 22, i: 37 };

/** Tratti `d` della marea, uno per ogni sequenza continua di giorni letti. */
export function marea(giorni) {
  const passo = MAREA.W / giorni.length;
  const tratti = [];
  let punti = [];
  const chiudi = () => {
    if (punti.length === 1) punti.push([punti[0][0] + passo * 0.6, punti[0][1]]);
    if (punti.length) {
      let d = `M${punti[0].map((v) => v.toFixed(1)).join(" ")}`;
      for (let i = 1; i < punti.length; i++) {
        const [ax, ay] = punti[i - 1];
        const [bx, by] = punti[i];
        const m = ((ax + bx) / 2).toFixed(1);
        d += `C${m} ${ay.toFixed(1)} ${m} ${by.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
      }
      tratti.push(d);
    }
    punti = [];
  };
  [...giorni].forEach((g, i) => {
    if (!(g in LIVELLO)) return chiudi();
    punti.push([(i + 0.5) * passo, LIVELLO[g] + (i % 2 ? 1.6 : -1.6)]);
  });
  chiudi();
  return tratti;
}
