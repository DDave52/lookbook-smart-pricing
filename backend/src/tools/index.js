import { z } from "zod";
import { CATEGORIE, LIMITI } from "../config.js";
import { stagionalita } from "./stagionalita.js";
import { storicoPrezzi } from "./storicoPrezzi.js";

const categoria = z.enum(CATEGORIE);
const ARGOMENTI = {
  storico_prezzi: z.strictObject({ brand: z.string().trim().min(1).max(LIMITI.brand), categoria }),
  stagionalita: z.strictObject({ categoria }),
};

// Il modello chiede, il back end decide: solo i tool in elenco e solo con argomenti validi.
export function creaEsecutoreTool(archivio) {
  return async (nome, argomenti) => {
    const schema = Object.hasOwn(ARGOMENTI, nome) ? ARGOMENTI[nome] : null;
    if (!schema) return { errore: "strumento non disponibile" };
    try {
      const dati = schema.parse(JSON.parse(argomenti));
      return nome === "storico_prezzi" ? await storicoPrezzi(dati, archivio) : stagionalita(dati);
    } catch {
      return { errore: "strumento non riuscito: prosegui senza questo dato" };
    }
  };
}
