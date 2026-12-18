import { getCollection } from "astro:content";
import { filtraArticoli, formattaDataIso, slugArticolo } from "../../lib/posts.mjs";
import { renderizzaPngOg } from "../../lib/og.mjs";

export async function getStaticPaths() {
  const voci = await getCollection("posts");
  const visibili = filtraArticoli(voci, { includiBozze: import.meta.env.DEV });
  return visibili.map((voce) => ({
    params: { slug: slugArticolo(voce) },
    props: { voce },
  }));
}

export const GET = async ({ props }) => {
  const { voce } = props;
  const png = await renderizzaPngOg({
    titolo: voce.data.titolo,
    descrizione: voce.data.descrizione,
    data: formattaDataIso(voce.data.data),
    tag: voce.data.tag,
    etichetta: "DISPATCH",
    bozza: Boolean(voce.data.draft),
  });
  return new Response(png, {
    headers: { "content-type": "image/png" },
  });
};
