import { z } from "zod";
import { CATEGORIE, LIMITI, STATI } from "../config.js";

// --- Quello che arriva dal front end ---
const foto = z
  .string()
  .max(LIMITI.fotoBase64, "La foto è troppo pesante.")
  .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/, "La foto deve essere JPEG, PNG o WebP.");

export const NuovaStima = z.strictObject({
  categoria: z.enum(CATEGORIE, "Scegli una categoria dall'elenco."),
  brand: z.string("Scrivi il brand.").trim().min(1, "Scrivi il brand.").max(LIMITI.brand, "Il brand è troppo lungo."),
  stato: z.enum(STATI, "Lo stato può essere nuovo, buono o usato."),
  foto,
});

export const Domanda = z.strictObject({
  conversationId: z.uuid("Conversazione non valida."),
  messaggio: z.string("Scrivi una domanda.").trim().min(1, "Scrivi una domanda.").max(LIMITI.messaggio, "Il messaggio è troppo lungo."),
});

export const IdConversazione = z.uuid("Conversazione non valida.");

// --- Quello che deve restituire il modello (schema imposto da OpenAI) ---
const campiStima = {
  suggested_price: z.number().describe("Prezzo consigliato in euro"),
  range: z.object({ min: z.number(), max: z.number() }).describe("Forchetta realistica in euro"),
  motivation: z.string().describe("Perché questo prezzo è adatto, in italiano"),
  selling_tips: z.array(z.string()).describe("Da 2 a 4 consigli pratici per vendere prima"),
};

export const OutputStima = z.object({
  capo_riconosciuto: z.boolean().describe("false se la foto non mostra un capo o un accessorio di moda"),
  ...campiStima,
});

export const OutputDomanda = z.object({
  reply: z.string().describe("Risposta alla domanda, in italiano"),
  ...campiStima,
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
