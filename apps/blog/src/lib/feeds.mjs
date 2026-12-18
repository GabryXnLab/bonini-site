import { BLOG, SITO, SITO_PERSONALE } from "./sito.mjs";
import { canonicalArticolo, filtraArticoli, slugArticolo, urlArticolo, urlAssoluto, urlOgArticolo } from "./posts.mjs";

function escapeXml(valore) {
  return String(valore)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function costruisciRss(voci, sito = SITO) {
  const pubblicati = filtraArticoli(voci, { includiBozze: false });
  const ultimaData = pubblicati[0]?.data.aggiornata ?? pubblicati[0]?.data.data;
  const selfUrl = urlAssoluto("/rss.xml", sito);
  const homeUrl = urlAssoluto("/", sito);

  const elementi = pubblicati
    .map((voce) => {
      const slug = slugArticolo(voce);
      const link = urlAssoluto(urlArticolo(slug), sito);
      const guid = canonicalArticolo(voce, sito);
      const categorie = (voce.data.tag ?? [])
        .map((t) => `      <category>${escapeXml(t)}</category>`)
        .join("\n");
      const commenti = voce.data.discussione
        ? `\n      <comments>${escapeXml(voce.data.discussione)}</comments>`
        : "";
      return [
        "    <item>",
        `      <title>${escapeXml(voce.data.titolo)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(guid)}</guid>`,
        `      <pubDate>${voce.data.data.toUTCString()}</pubDate>`,
        `      <description>${escapeXml(voce.data.descrizione)}</description>`,
        categorie ? categorie : null,
        commenti ? commenti.slice(1) : null,
        "    </item>",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const buildDate = ultimaData
    ? `\n    <lastBuildDate>${ultimaData.toUTCString()}</lastBuildDate>`
    : "";

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n` +
    `  <channel>\n` +
    `    <title>${escapeXml(BLOG.titoloCompleto)}</title>\n` +
    `    <link>${escapeXml(homeUrl)}</link>\n` +
    `    <description>${escapeXml(BLOG.descrizione)}</description>\n` +
    `    <language>${BLOG.lingua}</language>\n` +
    `    <atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml" />${buildDate}\n` +
    (elementi ? `${elementi}\n` : "") +
    `  </channel>\n` +
    `</rss>\n`
  );
}

export function costruisciJsonFeed(voci, sito = SITO) {
  const pubblicati = filtraArticoli(voci, { includiBozze: false });
  return {
    version: "https://jsonfeed.org/version/1.1",
    title: BLOG.titoloCompleto,
    home_page_url: urlAssoluto("/", sito),
    feed_url: urlAssoluto("/feed.json", sito),
    description: BLOG.descrizione,
    language: BLOG.lingua,
    icon: urlAssoluto("/og/blog.png", sito),
    authors: [
      {
        name: BLOG.autore,
        url: SITO_PERSONALE,
      },
    ],
    items: pubblicati.map((voce) => {
      const slug = slugArticolo(voce);
      const url = urlAssoluto(urlArticolo(slug), sito);
      const item = {
        id: canonicalArticolo(voce, sito),
        url,
        title: voce.data.titolo,
        summary: voce.data.descrizione,
        date_published: voce.data.data.toISOString(),
        image: urlAssoluto(urlOgArticolo(slug), sito),
      };
      if (voce.data.aggiornata) {
        item.date_modified = voce.data.aggiornata.toISOString();
      }
      if (voce.data.tag?.length) {
        item.tags = voce.data.tag;
      }
      if (voce.data.discussione) {
        item.external_url = voce.data.discussione;
      }
      return item;
    }),
  };
}
