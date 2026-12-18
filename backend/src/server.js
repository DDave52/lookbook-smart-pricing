import "dotenv/config";
import { creaModello } from "./ai/client.js";
import { creaApp } from "./app.js";
import { creaArchivioMemoria } from "./db/archivioMemoria.js";
import { creaServizio } from "./services/valutazione.js";

const { OPENAI_API_KEY, OPENAI_MODEL = "gpt-6.2-sol", FRONTEND_ORIGIN = "http://localhost:5173", PORT = 3001 } = process.env;
if (!OPENAI_API_KEY) {
  console.error("Manca OPENAI_API_KEY: copia .env.example in .env e inserisci la chiave.");
  process.exit(1);
}

const archivio = creaArchivioMemoria();
const modello = creaModello({ apiKey: OPENAI_API_KEY, modello: OPENAI_MODEL });
creaApp({ servizio: creaServizio({ modello, archivio }), origine: FRONTEND_ORIGIN }).listen(PORT, () =>
  console.log(`LookBook API su http://localhost:${PORT} · modello ${OPENAI_MODEL} · archivio: ${archivio.tipo}`),
);
