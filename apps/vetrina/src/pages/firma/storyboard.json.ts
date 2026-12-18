// La sola tappa firma di storia/storyboard.json (unica fonte), su tutto lo scroll della pagina /firma/.
import testo from "../../../../../storia/storyboard.json?raw";

const sb = JSON.parse(testo);
const firma = sb.tappe.find((t: { firma?: boolean }) => t.firma);

export const GET = () =>
  new Response(JSON.stringify({ ...sb, tappe: [{ ...firma, scroll: [0, 1] }] }), { headers: { "content-type": "application/json" } });
