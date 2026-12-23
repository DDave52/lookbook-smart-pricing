import "dotenv/config";
import { creaRicercaNuovo } from "./ai/ricercaNuovo.js";
import { creaRadar } from "./ai/radar.js";
import { creaTrascrittore } from "./ai/trascrizione.js";
import { creaModelloClaude } from "./ai/claude.js";
import { creaModello } from "./ai/client.js";
import { conRiserva } from "./ai/riserva.js";
import { creaApp } from "./app.js";
import { creaArchivioMemoria } from "./db/archivioMemoria.js";
import { creaArchivioPostgres } from "./db/archivioPostgres.js";
import { creaPool } from "./db/connessione.js";
import { creaServizio } from "./services/valutazione.js";
import { creaPrezzoDaNuovo } from "./tools/prezzoDaNuovo.js";

const { DATABASE_URL, NODE_ENV, OPENAI_API_KEY, OPENAI_MODEL = "gpt-6-luna", OPENAI_MODEL_ETICHETTE = "gpt-6.2-sol", ANTHROPIC_API_KEY, ANTHROPIC_MODEL = "claude-sonnet-5-6", FRONTEND_ORIGIN = "http://localhost:5173", PORT = 3001 } = process.env;
if (!OPENAI_API_KEY) {
  console.error("Manca OPENAI_API_KEY: copia .env.example in .env e inserisci la chiave.");
  process.exit(1);
}

if (!DATABASE_URL && NODE_ENV === "production") {
  console.error("Manca DATABASE_URL: online le conversazioni devono essere salvate.");
  process.exit(1);
}

const archivio = DATABASE_URL ? creaArchivioPostgres(creaPool(DATABASE_URL)) : creaArchivioMemoria();
// Senza chiave Anthropic l'app funziona lo stesso, solo senza riserva.
const riserva = ANTHROPIC_API_KEY ? creaModelloClaude({ apiKey: ANTHROPIC_API_KEY, modello: ANTHROPIC_MODEL }) : null;
const modello = conRiserva(creaModello({ apiKey: OPENAI_API_KEY, modello: OPENAI_MODEL, riserva: !!riserva }), riserva);
const prezzoDaNuovo = creaPrezzoDaNuovo(creaRicercaNuovo({ apiKey: OPENAI_API_KEY, modello: "gpt-6-luna" }));
creaApp({ servizio: creaServizio({ modello, archivio, prezzoDaNuovo, radar: creaRadar({ apiKey: OPENAI_API_KEY, modello: "gpt-6-luna", modelloPreciso: OPENAI_MODEL_ETICHETTE }), trascrittore: creaTrascrittore({ apiKey: OPENAI_API_KEY }) }), origine: FRONTEND_ORIGIN, intestazioneIp: process.env.RENDER && "cf-connecting-ip" }).listen(PORT, () =>
  console.log(`LookBook API su http://localhost:${PORT} · modello ${OPENAI_MODEL} · riserva: ${riserva?.nome ?? "nessuna"} · archivio: ${archivio.tipo}`),
);
