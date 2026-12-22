import cors from "cors";
import express from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { LIMITI } from "./config.js";
import { rottaValuta } from "./routes/valuta.js";

export function creaApp({ servizio, origine, limite = LIMITI.richiesteOgni15Min, limiteGiorno = LIMITI.richiesteAlGiorno, intestazioneIp, log = console.error }) {
  const app = express();
  app.set("trust proxy", 1);
  // Su Render ci sono più passaggi davanti al server e req.ip è l'indirizzo di uno di loro. Quello del visitatore lo scrive Cloudflare,
  // che sostituisce un eventuale valore inviato dal client.
  const visitatore = (req) => ipKeyGenerator((intestazioneIp && req.get(intestazioneIp)) || req.ip);
  app.disable("x-powered-by");
  app.use(cors({ origin: origine, exposedHeaders: ["x-client-id"] }));

  const limita = (limit) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    keyGenerator: visitatore,
    standardHeaders: true,
    legacyHeaders: false,
    message: { errore: { codice: "troppe_richieste", messaggio: "Hai fatto molte richieste. Riprova tra qualche minuto." } },
  });
  const tetto = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    limit: limiteGiorno,
    keyGenerator: () => "tutti",
    standardHeaders: false,
    legacyHeaders: false,
    message: { errore: { codice: "tetto_giornaliero", messaggio: "Per oggi la demo ha raggiunto il limite di richieste. Riprova domani." } },
  });
  // Prima il limite, poi la lettura del corpo: chi esagera non fa caricare 10 MB al server.
  app.use(rottaValuta(servizio, { scrittura: [limita(limite), tetto, express.json({ limit: LIMITI.corpoRichiesta })], lettura: limita(LIMITI.lettureOgni15Min) }));

  app.use((_req, res) => res.status(404).json({ errore: { codice: "non_trovato", messaggio: "Indirizzo non trovato." } }));

  app.use((err, _req, res, _next) => {
    let [stato, codice, messaggio] = [500, "errore_interno", "Qualcosa non ha funzionato. Riprova tra poco."];
    if (err.codice) [stato, codice, messaggio] = [err.stato, err.codice, err.message];
    else if (err.type === "entity.too.large") [stato, codice, messaggio] = [413, "richiesta_troppo_grande", "Foto o registrazione troppo pesanti."];
    else if (err.type === "entity.parse.failed") [stato, codice, messaggio] = [400, "dati_non_validi", "Richiesta non valida."];
    else if (err.status === 429) [stato, codice, messaggio] = [503, "ai_occupata", "Il servizio è molto richiesto. Riprova tra un minuto."];
    else if (/Timeout|Connection/.test(err.constructor?.name)) [stato, codice, messaggio] = [504, "ai_lenta", "La risposta sta impiegando troppo. Riprova."];
    // Nel log solo tipo e stato dell'errore: mai foto, messaggi o chiavi.
    if (stato >= 500) log(JSON.stringify({ quando: new Date().toISOString(), codice, tipo: err.constructor?.name, stato_esterno: err.status ?? null }));
    res.status(stato).json({ errore: { codice, messaggio, ...err.dettagli } });
  });
  return app;
}
