// Quando una tavola entra in vista il disegno, già in pagina come immagine, diventa SVG in linea: così il tratto si disegna
// e l'organismo respira. Se qualcosa va storto resta l'immagine.
export function avviaTavole(radice = document) {
  const img = [...radice.querySelectorAll("img[data-tavola]")];
  if (!img.length || typeof IntersectionObserver === "undefined" || typeof DOMParser === "undefined") return () => {};
  const mostra = async (el) => {
    try {
      const res = await fetch(el.getAttribute("src"));
      if (!res.ok) throw new Error(String(res.status));
      const svg = new DOMParser().parseFromString(await res.text(), "image/svg+xml").documentElement;
      if (svg.nodeName !== "svg") throw new Error("non è un disegno");
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", el.alt);
      svg.setAttribute("class", "disegno disegno-vivo");
      el.replaceWith(document.importNode(svg, true));
    } catch {
      el.setAttribute("data-ferma", "");
    }
  };
  const vista = new IntersectionObserver((voci) => {
    for (const v of voci) {
      if (!v.isIntersecting) continue;
      vista.unobserve(v.target);
      void mostra(v.target);
    }
  }, { threshold: 0.15 });
  for (const el of img) { el.setAttribute("data-attesa", ""); vista.observe(el); }
  return () => vista.disconnect();
}
