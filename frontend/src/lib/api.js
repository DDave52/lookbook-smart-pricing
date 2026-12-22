const URL_API = `${import.meta.env.VITE_API_URL ?? "http://localhost:3001"}/api/valuta`;
const CHIAVE = "lookbook-client-id";
const ATTESA_MAX = 120_000;

// Id anonimo creato dal server: serve solo a ritrovare le proprie conversazioni.
async function chiama(url, opzioni = {}) {
  const id = localStorage.getItem(CHIAVE);
  let r, corpo;
  try {
    r = await fetch(url, {
      ...opzioni,
      headers: { ...(opzioni.body && { "content-type": "application/json" }), ...(id && { "x-client-id": id }) },
      signal: AbortSignal.timeout(ATTESA_MAX),
    });
    corpo = await r.json();
  } catch (e) {
    throw new Error(e.name === "TimeoutError" ? "La risposta sta impiegando troppo. Riprova." : "Non riesco a raggiungere il server. Controlla la connessione e riprova.");
  }
  if (!r.ok) throw Object.assign(new Error(corpo.errore?.messaggio ?? "Qualcosa non ha funzionato. Riprova."), { campo: corpo.errore?.campo, visto: corpo.errore?.visto, fonte: corpo.errore?.fonte, insieme: corpo.errore?.insieme });
  const nuovo = r.headers.get("x-client-id");
  if (nuovo) localStorage.setItem(CHIAVE, nuovo);
  return corpo;
}

export const trascrivi = (audio) => chiama(URL_API, { method: "POST", body: JSON.stringify({ azione: "trascrivi", audio }) });
export const invia = (dati) => chiama(URL_API, { method: "POST", body: JSON.stringify(dati) });
export const rileggi = (id) => chiama(`${URL_API}?conversationId=${encodeURIComponent(id)}`);
export const elenco = () => chiama(URL_API);
