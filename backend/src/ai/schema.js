import { z } from "zod";
import { AZIONI, CATEGORIE, LIMITI, STATI } from "../config.js";

// --- Quello che arriva dal front end: un oggetto diverso per ogni azione dell'unico endpoint ---
const foto = z
  .string()
  .max(LIMITI.fotoBase64, "Una delle foto è troppo pesante.")
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, "Le foto devono essere JPEG, PNG o WebP.");
const conversationId = z.uuid("Conversazione non valida.");
const testoLibero = (max, vuoto, lungo) => z.string(vuoto).trim().min(1, vuoto).max(max, lungo);

export const Richiesta = z.discriminatedUnion(
  "azione",
  [
    z.strictObject({
      azione: z.literal("stima"),
      categoria: z.enum(CATEGORIE, "Scegli una categoria dall'elenco."),
      brand: testoLibero(LIMITI.brand, "Scrivi il brand.", "Il brand è troppo lungo."),
      stato: z.enum(STATI, "Scegli le condizioni dall'elenco."),
      foto: z.array(foto, "Aggiungi almeno una foto.").min(1, "Aggiungi almeno una foto.").max(LIMITI.foto, `Puoi caricare al massimo ${LIMITI.foto} foto.`),
      // l'utente ha visto l'avviso e tiene la sua scelta
      categoria_confermata: z.boolean().optional(),
      brand_confermato: z.boolean().optional(),
    }),
    z.strictObject({ azione: z.literal("domanda"), conversationId, messaggio: testoLibero(LIMITI.messaggio, "Scrivi una domanda.", "Il messaggio è troppo lungo.") }),
    z.strictObject({ azione: z.literal("domande"), conversationId }),
    z.strictObject({
      azione: z.literal("annuncio"),
      conversationId,
      risposte: z
        .array(z.strictObject({ domanda: z.string().trim().min(1).max(LIMITI.stile), risposta: z.string().trim().max(LIMITI.risposta, "Una risposta è troppo lunga.") }))
        .max(LIMITI.domandeAnnuncio),
      stile: z.string().trim().max(LIMITI.stile, "La richiesta di modifica è troppo lunga.").optional(),
    }),
    z.strictObject({
      azione: z.literal("trascrivi"),
      audio: z
        .string()
        .max(LIMITI.audioBase64, "La registrazione è troppo lunga: massimo un minuto.")
        .regex(/^data:audio\/(webm|mp4|ogg|mpeg|wav|x-m4a)(;\s?codecs="?[\w.,-]+"?)?;base64,[A-Za-z0-9+/]+=*$/, "Formato audio non supportato."),
    }),
  ],
  { error: (p) => (p.code === "invalid_union" ? `Azione non valida: usa ${AZIONI.join(", ")}.` : undefined) },
);

export const IdConversazione = conversationId;

// --- Quello che deve restituire il modello (schema imposto da OpenAI) ---
const campiStima = {
  suggested_price: z.number().describe("Prezzo consigliato in euro"),
  range: z.object({ min: z.number(), max: z.number() }).describe("Forchetta realistica in euro"),
  motivation: z.string().describe("Perché questo prezzo è adatto, in italiano"),
  selling_tips: z.array(z.string()).describe("Da 2 a 4 consigli pratici per vendere prima"),
};

export const OutputStima = z.object({
  capo_riconosciuto: z.boolean().describe("false se le foto non mostrano un capo o un accessorio di moda"),
  categoria_vista: z.enum([...CATEGORIE, "non chiara"]).describe("Categoria del capo mostrato nelle foto, anche se diversa da quella dichiarata"),
  nomi_sul_capo: z.array(z.string()).describe("Nomi di marchi, linee o persone che vedi su etichette e cartellini, copiati come sono scritti. Vuoto se non ce ne sono"),
  dettagli_visti: z.string().describe("Cosa si vede nelle foto: colore, materiale, modello, etichette, difetti. Massimo 400 caratteri"),
  da_sistemare: z.array(z.object({ cosa: z.string().describe("Cosa si vede, per esempio: tessuto stropicciato"), rimedio: z.string().describe("Cosa fare prima di rifare le foto") })).describe("Da 0 a 3 cose temporanee che spariscono prima di rifare le foto: tessuto stropicciato, pelucchi, polvere. Mai macchie, buchi o usura"),
  avvisi: z.array(z.string()).describe("Da 0 a 3 frasi brevi: contraddizioni tra foto e dati che chi vende deve controllare. Vuoto se tutto torna"),
  ordine_foto: z.array(z.number().int()).describe("Tutti i numeri delle foto, dalla prima da mostrare all'ultima, nell'ordine migliore per vendere"),
  motivo_ordine: z.string().describe("Una frase breve: perché quell'ordine aiuta a vendere"),
  ...campiStima,
});

export const OutputDomanda = z.object({
  reply: z.string().describe("Risposta alla domanda, in italiano"),
  ...campiStima,
});

export const OutputDomande = z.object({
  domande: z.array(z.object({ testo: z.string(), esempio: z.string().describe("Esempio di risposta breve") })).describe("Da 2 a 4 domande"),
});

export const OutputAnnuncio = z.object({
  titolo: z.string().describe("Titolo dell'annuncio, massimo 70 caratteri"),
  descrizione: z.string().describe("Testo dell'annuncio, da 80 a 1200 caratteri"),
});

// Regole che lo schema di OpenAI non sa imporre: le controlla il codice, non il modello.
export function problemaNellaStima(s) {
  const { min, max } = s.range;
  const numeri = [s.suggested_price, min, max];
  if (!numeri.every(Number.isFinite) || min <= 0) return "I prezzi devono essere numeri maggiori di zero.";
  if (!(min <= s.suggested_price && s.suggested_price <= max)) return "Il prezzo consigliato deve stare tra min e max.";
  if (!s.motivation.trim()) return "Manca la motivazione.";
  if (s.selling_tips.length < 2 || s.selling_tips.length > 4) return "Servono da 2 a 4 consigli di vendita.";
  return null;
}

// L'ordine proposto vale solo se contiene ogni foto una volta. Se è sbagliato si fa a meno: la stima resta buona.
export function ordineValido(ordine, quante) {
  if (quante < 2 || ordine?.length !== quante) return null;
  const posti = ordine.map((n) => n - 1);
  return new Set(posti).size === quante && posti.every((i) => i >= 0 && i < quante) ? posti : null;
}

export function problemaNelleDomande({ domande }) {
  if (domande.length < 2 || domande.length > 4) return "Servono da 2 a 4 domande.";
  if (domande.some((d) => !d.testo.trim() || d.testo.length > LIMITI.stile)) return "Ogni domanda deve essere breve e non vuota.";
  return null;
}

// I marketplace vietano contatti e link fuori piattaforma: un annuncio che li contiene non si consegna.
const CONTATTI = /https?:\/\/|www\.|(^|\s)@\w|\w@\w|(?<!\d)(\+?39[\s.-]?)?3\d{2}[\s.-]?\d{3}[\s.-]?\d{3,4}(?!\d)|whats\s?app|telegram|instagram/i;
// Le pieghe da stirare non sono un difetto: si scrivono solo se le ha dichiarate chi vende.
const PIEGHE = /stropicciat|sgualcit|spiegazzat|stirar|stirat/i;
export function problemaNellAnnuncio({ titolo, descrizione }, scrittoDaChiVende = "", { precedente = "", stile = "" } = {}) {
  if (!titolo.trim() || titolo.length > 80) return "Il titolo deve avere al massimo 70 caratteri.";
  if (descrizione.trim().length < 80 || descrizione.length > 1500) return "La descrizione deve avere tra 80 e 1200 caratteri.";
  if (PIEGHE.test(titolo + " " + descrizione) && !PIEGHE.test(scrittoDaChiVende)) return "Non scrivere che il tessuto è stropicciato o da stirare: si sistema prima delle foto.";
  // Se chi vende le ha dichiarate, una riscrittura non può farle sparire, a meno che lo chieda.
  if (PIEGHE.test(precedente) && !PIEGHE.test(descrizione) && !PIEGHE.test(stile)) return "Mantieni il difetto già dichiarato: il tessuto stropicciato.";
  if (CONTATTI.test(titolo + " " + descrizione)) return "Non inserire link, email, numeri di telefono o altri contatti.";
  return null;
}
