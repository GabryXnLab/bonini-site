export const ACTION_MODULO = "/invia";

export const ERRORI_MODULO = {
  it: {
    invio: "Invio in corso…",
    ok: "Grazie, il messaggio è partito. Ti rispondo presto.",
    errore: "Non sono riuscito a inviare il messaggio. Riprova o scrivimi all'indirizzo email qui sotto.",
    erroreCampi: "Controlla i campi evidenziati e riprova.",
    erroreNome: "Scrivi il tuo nome.",
    erroreEmail: "Inserisci un indirizzo email valido.",
    erroreMessaggio: "Scrivi un messaggio (massimo 5000 caratteri).",
    errore403: "Verifica antispam non riuscita o origine non ammessa. Riprova o scrivi per email.",
    errore429: "Troppi invii ravvicinati: attendi qualche minuto e riprova.",
    errore502: "Il servizio di inoltro email non ha risposto. Scrivimi all'indirizzo email qui sotto.",
    erroreRete: "Connessione assente o interrotta. Riprova oppure scrivi all'indirizzo email qui sotto.",
    inviatoSenzaJs: "Grazie, il messaggio è partito. Ti rispondo presto.",
    riepilogoDemo: "Anteprima di prova (nessuna email inviata)",
  },
  en: {
    invio: "Sending…",
    ok: "Thank you, your message is on its way. I will reply soon.",
    errore: "I could not send the message. Please try again or write to the email address below.",
    erroreCampi: "Please check the highlighted fields and try again.",
    erroreNome: "Please enter your name.",
    erroreEmail: "Please enter a valid email address.",
    erroreMessaggio: "Please write a message (up to 5000 characters).",
    errore403: "Antispam check failed or origin not allowed. Please retry or email me.",
    errore429: "Too many attempts in a short time: please wait a few minutes.",
    errore502: "The email relay did not respond. Please write to the email address below.",
    erroreRete: "Network error or offline. Please retry or write to the email address below.",
    inviatoSenzaJs: "Thank you, your message is on its way. I will reply soon.",
    riepilogoDemo: "Test preview (no email sent)",
  },
};
