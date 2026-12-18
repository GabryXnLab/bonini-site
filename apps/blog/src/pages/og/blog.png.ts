import { BLOG } from "../../lib/sito.mjs";
import { renderizzaPngOg } from "../../lib/og.mjs";

export const GET = async () => {
  const png = await renderizzaPngOg({
    titolo: BLOG.titolo,
    descrizione: BLOG.descrizione,
    etichetta: "ENGINEERING LOG · RSS & JSON FEED",
    tag: ["builds", "ci", "agents"],
  });
  return new Response(png, {
    headers: { "content-type": "image/png" },
  });
};
