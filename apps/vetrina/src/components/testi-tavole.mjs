// Testi dei pannelli e delle pagine interne che non stanno in testi.mjs. Le frasi delle misure usano solo numeri già
// presenti in contenuti/prodotti.json (lo controlla test/tavole.test.mjs).
export const FRASI_MISURE = {
  "altezza-tavola": { it: "Tavole alte fino a 16 383 px, lette a fasce di 512", en: "Panels up to 16 383 px tall, read in strips of 512" },
  "box64-contro-qemu": { it: "46 s contro 316 s", en: "46 s against 316 s" },
  "costo-sessione": { it: "143 $ l'orchestratore, 58 $ i suoi 28 subagenti", en: "143 $ for the orchestrator, 58 $ for its 28 subagents" },
  "code-mode-esiti-grandi": { it: "85-100 % contro 5 % sugli esiti grandi", en: "85-100 % against 5 % on large results" },
  "richieste-al-secondo": { it: "1,08 richieste al secondo contro 0,26", en: "1.08 requests per second against 0.26" },
  "avvio-fino-alla-home": { it: "7,8 s dallo standby alla home", en: "7.8 s from standby to the home screen" },
};

export const TAVOLE = {
  it: {
    chiudi: "Torna alla scena",
    apriPagina: { prodotti: "Leggi le tavole a pagina intera", insight: "Leggi tutti gli insight", infrastruttura: "Apri la carta a pagina intera", cv: "Apri il CV a pagina intera, da stampare", contatti: "Apri la pagina dei contatti" },
    sotto: { prodotti: "Sei progetti pubblici, ognuno accanto all'organismo che gli somiglia.", insight: "Come lavoro con gli agenti, che cosa li tiene in piedi e su quali macchine.", infrastruttura: "Tre macchine e la rete che le unisce, con lo stato dei servizi misurato dal vivo.", contatti: "Quello che scrivi arriva alla mia casella di posta." },
    prossima: "Più in basso",
    superficie: "Superficie",
    codice: "Il codice è su GitHub:",
    misurato: "Misurato il",
    fonte: "leggi la fonte",
    unTratto: "Un tratto per ogni dollaro.",
    cartaAlt: "Carta batimetrica disegnata: due rilievi del fondo con le tre macchine, unite da un cavo punteggiato.",
    notaCarta: "Le isobate sono un disegno, le posizioni anche: di vero ci sono i ruoli.",
    vivo: {
      statico: ["Lo stato dal vivo non è ancora collegato.", "La carta qui sopra vale comunque. Le misure compariranno quando il servizio che le pubblica sarà acceso."],
      errore: ["Le misure non arrivano.", "Non riesco a leggere lo stato dei servizi in questo momento. Puoi riprovare."],
      caricamento: "Leggo le ultime misure…",
      nota: "Ultime misure note quando la pagina è stata costruita.",
      statiGruppo: "Su ogni riga la marea degli ultimi 90 giorni: alta quando tutto funziona, scende con un guasto, si interrompe dove manca la lettura.",
    },
    lettera: { nome: "Mi chiamo", email: "Puoi rispondermi a", bottiglia: "Una bottiglia con un foglio dentro, che galleggia", diretti: "Oppure scrivimi direttamente a", oppure: "o guarda", privacy: "Informativa completa", demo: "Modulo in prova: in questa versione la verifica contro i messaggi automatici è spenta." },
  },
  en: {
    chiudi: "Back to the scene",
    apriPagina: { prodotti: "Read the plates full page", insight: "Read all the insights", infrastruttura: "Open the chart full page", cv: "Open the CV full page, ready to print", contatti: "Open the contact page" },
    sotto: { prodotti: "Six public projects, each next to the creature it resembles.", insight: "How I work with agents, what keeps them going and on which machines.", infrastruttura: "Three machines and the network joining them, with service status measured live.", contatti: "What you write here lands in my inbox." },
    prossima: "Further down",
    superficie: "Surface",
    codice: "The code is on GitHub:",
    misurato: "Measured on",
    fonte: "read the source",
    unTratto: "One stroke per dollar.",
    cartaAlt: "Drawn bathymetric chart: two rises of the seabed with the three machines, joined by a dotted cable.",
    notaCarta: "The depth lines are a drawing and so are the positions: only the roles are real.",
    vivo: {
      statico: ["Live status is not connected yet.", "The chart above still holds. Measurements will appear once the service that publishes them is on."],
      errore: ["The measurements are not coming through.", "I cannot read the status of the services right now. You can try again."],
      caricamento: "Reading the latest measurements…",
      nota: "Latest known measurements when this page was built.",
      statiGruppo: "Each line is the tide of the last 90 days: high when everything works, falling with a fault, broken where the reading is missing.",
    },
    lettera: { nome: "My name is", email: "You can reply to", bottiglia: "A floating bottle with a sheet of paper inside", diretti: "Or write to me directly at", oppure: "or have a look at", privacy: "Full notice", demo: "Trial form: in this version the check against automated messages is off." },
  },
};

export const dataLunga = (iso, lingua) =>
  new Intl.DateTimeFormat(lingua === "it" ? "it-IT" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
