// Una specie per prodotto (storia/REGIA-2.md). Il file del disegno esce in /tavole/<id>.svg.
import clione from "./clione.mjs";
import ctenoforo from "./ctenoforo.mjs";
import diatomea from "./diatomea.mjs";
import nautilo from "./nautilo.mjs";
import polpo from "./polpo.mjs";
import radiolario from "./radiolario.mjs";

export const SPECIE = {
  kagami: { disegna: ctenoforo, misura: [800, 800], nome: { it: "Ctenoforo del genere Bolinopsis", en: "Comb jelly of the genus Bolinopsis" } },
  "build-kit": { disegna: radiolario, misura: [900, 900], nome: { it: "Radiolario dal guscio a traliccio", en: "Radiolarian with a lattice shell" } },
  turncost: { disegna: nautilo, misura: [860, 700], nome: { it: "Nautilo con le camere del guscio in vista", en: "Nautilus with its shell chambers visible" } },
  "techne-bench": { disegna: diatomea, misura: [900, 890], nome: { it: "Diatomea a disco, di fronte e di profilo", en: "Disc diatom, front and side view" } },
  tinydecider: { disegna: clione, misura: [840, 880], nome: { it: "Clione, l'angelo di mare", en: "Clione, the sea angel" } },
  "ludus-ps5": { disegna: polpo, misura: [900, 880], nome: { it: "Polpo di vetro", en: "Glass octopus" } },
};
