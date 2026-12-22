import { z } from "zod";
import { CATEGORIE, LIMITI } from "../config.js";
import { stagionalita } from "./stagionalita.js";
import { storicoPrezzi } from "./storicoPrezzi.js";

const categoria = z.enum(CATEGORIE);
const brand = z.string().trim().min(1).max(LIMITI.brand);
const ARGOMENTI = {
  storico_prezzi: z.strictObject({ brand, categoria }),
  stagionalita: z.strictObject({ categoria }),
  prezzo_da_nuovo: z.strictObject({ brand, categoria, descrizione: z.string().trim().min(1).max(LIMITI.descrizione) }),
};

// Il modello chiede, il back end decide: solo i tool in elenco e solo con argomenti validi.
export function creaEsecutoreTool(archivio, prezzoDaNuovo) {
  const esegui = {
    storico_prezzi: (dati) => storicoPrezzi(dati, archivio),
    stagionalita: (dati) => stagionalita(dati),
    ...(prezzoDaNuovo && { prezzo_da_nuovo: prezzoDaNuovo }),
  };
  return async (nome, argomenti) => {
    if (!Object.hasOwn(esegui, nome)) return { errore: "strumento non disponibile" };
    try {
      return await esegui[nome](ARGOMENTI[nome].parse(JSON.parse(argomenti)));
    } catch {
      return { errore: "strumento non riuscito: prosegui senza questo dato" };
    }
  };
}
