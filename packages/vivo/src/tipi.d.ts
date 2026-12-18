/* Generato da schema/istantanea.schema.json con `pnpm --filter vivo genera`. Non modificare. */

/**
 * UTC, minuti arrotondati a 5, secondi zero
 */
export type Istante5 = string
export type Id = string
export type Testo = string
export type Percentuale = (number | null)
export type Giorno = string

/**
 * Dati vivi della vetrina: stato (rapido) e lento. Schema chiuso, vedi handoff DATI-VIVI.md.
 */
export interface Istantanea {
stato: Stato
lento: Lento
}
export interface Stato {
v: 1
generato_il: Istante5
ritardo_min: number
/**
 * @maxItems 12
 */
gruppi: {
id: Id
nome: Bilingue
stato: ("operativo" | "degradato" | "interrotto" | "sconosciuto")
su: (number | null)
totale: number
disponibilita: {
g7: Percentuale
g30: Percentuale
g90: Percentuale
}
/**
 * 90 lettere, una per giorno, dal più vecchio: o operativo, d degradato, i interrotto, n sconosciuto
 */
giorni90: string
}[]
/**
 * Solo incidenti chiusi, titolo senza causa tecnica
 * 
 * @maxItems 10
 */
incidenti: {
titolo: Bilingue
aperto_il: Giorno
chiuso_il: Giorno
}[]
}
export interface Bilingue {
en: Testo
it: Testo
}
export interface Lento {
v: 1
generato_il: Istante5
attivita: {
/**
 * Contributi pubblici + privati, un solo numero per settimana ISO
 * 
 * @maxItems 53
 */
settimane: {
settimana: string
contributi: number
}[]
}
/**
 * @maxItems 30
 */
prodotti: Prodotto[]
/**
 * @maxItems 10
 */
ora: {
data: Giorno
testo: Bilingue
}[]
}
export interface Prodotto {
id: Id
repo: string
descrizione: string
linguaggio: (string | null)
in_vetrina: boolean
ultimo_rilascio: (null | {
tag: string
data: Giorno
})
aggiornato_il: Giorno
stelle: (null | number)
ci: (null | {
esito_30g: ("ok" | "instabile" | "rosso" | "sconosciuto")
})
/**
 * @maxItems 12
 */
misure: Misura[]
}
export interface Misura {
id: Id
valore: (number | null)
unita: string
fonte: string
misurato_il: Giorno
esito: ("ok" | "errore" | "non_misurato")
}
