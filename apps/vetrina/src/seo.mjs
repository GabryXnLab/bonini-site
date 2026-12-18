// Indirizzi assoluti, hreflang e dati strutturati (P-03). Tutto da contenuti/ (cv): nessun dato nuovo.
export const SITO = "https://bonini.metisnet.dev";

const assoluto = (percorso) => new URL(percorso, SITO).href;

// `percorsoEn` e `percorsoIt`: i due indirizzi della stessa pagina. La home inglese vive anche a `/` (x-default).
export function linkLingue({ percorsoEn, percorsoIt, home = false }) {
  return [
    { hreflang: "en", href: assoluto(percorsoEn) },
    { hreflang: "it", href: assoluto(percorsoIt) },
    { hreflang: "x-default", href: assoluto(home ? "/" : percorsoEn) },
  ];
}

export function persona(cv, ruolo) {
  return {
    "@type": "Person",
    "@id": `${SITO}/#persona`,
    name: cv.nome,
    url: SITO + "/",
    description: ruolo,
    address: { "@type": "PostalAddress", addressLocality: cv.zona },
    sameAs: [cv.github],
  };
}

export function jsonLd({ cv, ruolo, lingua, tipo, urlPagina }) {
  const p = persona(cv, ruolo);
  if (tipo === "cv") {
    return {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      url: urlPagina,
      inLanguage: lingua,
      mainEntity: p,
    };
  }
  return { "@context": "https://schema.org", ...p };
}
