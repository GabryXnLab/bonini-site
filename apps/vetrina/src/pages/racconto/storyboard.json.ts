// Lo storyboard di storia/storyboard.json (unica fonte) ridotto alle tappe costruite, con le quote di scroll originali.
import testo from "../../../../../storia/storyboard.json?raw";
import { MODULI } from "../../scena/costruite.mjs";

const sb = JSON.parse(testo);

export const GET = () =>
  new Response(JSON.stringify({ ...sb, tappe: sb.tappe.filter((t: { id: string }) => t.id in MODULI) }), { headers: { "content-type": "application/json" } });
