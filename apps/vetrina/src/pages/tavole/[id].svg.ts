import { CARTA, bottiglia, carta } from "../../illustrazioni/correnti.mjs";
import { SPECIE } from "../../illustrazioni/specie.mjs";
import { tavola } from "../../illustrazioni/tratto.mjs";

const DISEGNI: Record<string, () => string> = {
  ...Object.fromEntries(Object.entries(SPECIE).map(([id, s]) => [id, s.disegna])),
  carta: () => tavola({ larghezza: CARTA.W, altezza: CARTA.H, corpo: carta() }),
  bottiglia: () => tavola({ larghezza: 420, altezza: 400, corpo: bottiglia() }),
};

export const getStaticPaths = () => Object.keys(DISEGNI).map((id) => ({ params: { id } }));
export const GET = ({ params }: { params: { id: string } }) =>
  new Response(DISEGNI[params.id](), { headers: { "content-type": "image/svg+xml" } });
