import { ROTTE, dati, percorso } from "./lib/dati.mjs";

export const SITO = "https://servizi.metisnet.dev";

/**
 * Converte un percorso relativo in URL assoluto canonico su servizi.metisnet.dev.
 * @param {string} p
 */
export const canonicalUrl = (p) => new URL(p, SITO).href;

/**
 * Restituisce i link hreflang (it, en, x-default) per una pagina nota o gateway.
 * @param {"home"|"a-distanza"|"temi"|"moduli"|"privacy"} [pagina="home"]
 */
export function linkLingue(pagina = "home") {
  const coppia = ROTTE[pagina] ?? ROTTE.home;
  return [
    { hreflang: "it", href: canonicalUrl(coppia.it) },
    { hreflang: "en", href: canonicalUrl(coppia.en) },
    {
      hreflang: "x-default",
      href: canonicalUrl(pagina === "home" ? "/" : coppia.en),
    },
  ];
}

/**
 * Dati strutturati Schema.org (solo dati pubblici di sito.json).
 * @param {{ lingua: "it"|"en", pagina?: string, urlPagina?: string }} opts
 */
export function jsonLd({ lingua, pagina = "home", urlPagina }) {
  const a = dati.attivita;
  const descr = dati.testi[lingua]?.descrizione ?? dati.testi.it.descrizione;
  const service = {
    "@type": "ProfessionalService",
    "@id": `${SITO}/#attivita`,
    name: a.nome,
    description: a.categoria[lingua] ?? descr,
    url: canonicalUrl(percorso(lingua, "home")),
    areaServed: [
      { "@type": "AdministrativeArea", name: "Val di Sieve" },
      { "@type": "Country", name: "IT" },
    ],
    address: {
      "@type": "PostalAddress",
      addressLocality: a.indirizzo.citta,
      addressRegion: a.indirizzo.provincia,
      addressCountry: a.indirizzo.paese,
    },
    founder: {
      "@type": "Person",
      name: a.titolare,
    },
  };

  if (pagina === "home") {
    return { "@context": "https://schema.org", ...service };
  }

  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    url: urlPagina ?? canonicalUrl(percorso(lingua, pagina)),
    inLanguage: lingua,
    isPartOf: { "@id": `${SITO}/#attivita` },
    about: service,
  };
}
