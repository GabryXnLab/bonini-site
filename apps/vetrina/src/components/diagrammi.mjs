// Attiva i diagrammi SVG solo quando visibili nel viewport (IntersectionObserver).
// Senza JS i diagrammi restano già visibili e leggibili; con JS animano al bisogno e si fermano fuori vista.

export function avviaDiagrammi(radice = document) {
  const nodi = [...radice.querySelectorAll("[data-diagramma]")];
  if (!nodi.length) return () => {};

  if (typeof IntersectionObserver === "undefined") {
    for (const el of nodi) el.setAttribute("data-visibile", "true");
    return () => {};
  }

  const obs = new IntersectionObserver(
    (voci) => {
      for (const v of voci) {
        v.target.setAttribute("data-visibile", v.isIntersecting ? "true" : "false");
      }
    },
    { threshold: 0.12 }
  );

  for (const el of nodi) {
    el.setAttribute("data-diagramma-pronto", "");
    obs.observe(el);
  }

  return () => obs.disconnect();
}
