import { LIMITI } from "../config.js";

// Si passa alla riserva solo se il fornitore non può rispondere: chiave o credito, troppe richieste, guasto, attesa scaduta.
// Una richiesta sbagliata (400) è un errore nostro: cambiare modello lo nasconderebbe.
const nonDisponibile = (e) => [401, 402, 403, 404, 408, 429].includes(e.status) || e.status >= 500 || /Timeout|Connection/.test(e.constructor?.name);

export function conRiserva(principale, riserva, { log = console.error, adesso = Date.now } = {}) {
  if (!riserva) return principale;
  let fermoFino = 0; // dopo un guasto, per un minuto si va subito alla riserva invece di aspettare ogni volta
  return {
    nome: principale.nome,
    async genera(richiesta) {
      let guasto;
      if (adesso() >= fermoFino) {
        try {
          return await principale.genera(richiesta);
        } catch (e) {
          if (!nonDisponibile(e)) throw e;
          guasto = e;
          fermoFino = adesso() + LIMITI.pausaPrincipaleMs;
        }
      }
      // Solo tipo e stato: mai foto, messaggi o chiavi.
      log(JSON.stringify({ quando: new Date(adesso()).toISOString(), codice: "riserva", modello: riserva.nome, tipo: guasto?.constructor?.name ?? null, stato_esterno: guasto?.status ?? null }));
      try {
        return { ...(await riserva.genera(richiesta)), modello: riserva.nome };
      } catch (e) {
        fermoFino = 0; // se anche la riserva non va, la prossima volta si riparte dal principale
        throw guasto ?? e;
      }
    },
  };
}
