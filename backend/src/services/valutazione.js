import { LIMITI } from "../config.js";
import { ErroreApp } from "../errori.js";
import { contestoDomanda, messaggioStima, SYSTEM_PROMPT, VERSIONE_PROMPT } from "../ai/prompt.js";
import { OutputDomanda, OutputStima, problemaNellaStima } from "../ai/schema.js";
import { creaEsecutoreTool } from "../tools/index.js";

const oggi = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
const soloStima = ({ suggested_price, range, motivation, selling_tips }) => ({ suggested_price, range, motivation, selling_tips });
const nonTrovata = () => new ErroreApp(404, "non_trovata", "Non trovo questa conversazione.");

// Il prezzo da nuovo trovato dalla ricerca, con la pagina da cui viene.
const prezzoNuovoDa = (tool) => tool.findLast((t) => t.riservato?.prezzo_nuovo)?.riservato.prezzo_nuovo;

export function creaServizio({ modello, archivio, prezzoDaNuovo }) {
  const eseguiTool = creaEsecutoreTool(archivio, prezzoDaNuovo);

  // Chiama il modello, controlla la stima e ritenta una sola volta spiegando cosa non andava.
  async function generaControllata(richiesta) {
    const token = { input: 0, output: 0 };
    const toolUsati = [];
    let input = richiesta.input;
    for (let tentativo = 1; tentativo <= 2; tentativo++) {
      const r = await modello.genera({ ...richiesta, input, istruzioni: SYSTEM_PROMPT, eseguiTool });
      toolUsati.push(...r.toolUsati);
      token.input += r.token.input;
      token.output += r.token.output;
      if (r.dati?.capo_riconosciuto === false)
        throw new ErroreApp(422, "capo_non_riconosciuto", "Nella foto non riconosco un capo. Prova con un'altra foto, ben illuminata.");
      const problema = r.dati ? problemaNellaStima(r.dati) : "La risposta non rispettava il formato.";
      if (!problema) return { dati: r.dati, meta: { modello: modello.nome, versione_prompt: VERSIONE_PROMPT, token, tool: toolUsati } };
      input = [...richiesta.input, { role: "user", content: `La risposta precedente non era valida: ${problema} Riprova.` }];
    }
    throw new ErroreApp(502, "stima_non_valida", "Non sono riuscito a fare una stima affidabile. Riprova tra poco.");
  }

  return {
    async nuovaStima({ foto, ...capo }, proprietario) {
      const { dati, meta } = await generaControllata({
        schema: OutputStima,
        nomeSchema: "stima",
        input: [{ role: "user", content: [{ type: "input_text", text: messaggioStima(capo, oggi()) }, { type: "input_image", image_url: foto, detail: "auto" }] }],
      });
      const nuovo = prezzoNuovoDa(meta.tool);
      const stima = { ...soloStima(dati), ...(nuovo && { prezzo_nuovo: nuovo }) };
      // La foto non viene salvata: restano i dati del capo e la stima.
      const conversationId = await archivio.creaConversazione({ proprietario, capo, messaggi: [{ ruolo: "assistente", testo: null, stima, meta }] });
      return { conversationId, ...stima };
    },

    async domanda({ conversationId, messaggio }, proprietario) {
      const c = await archivio.leggiConversazione(conversationId, proprietario);
      if (!c) throw nonTrovata();
      if (c.messaggi.filter((m) => m.ruolo === "utente").length >= LIMITI.messaggiPerConversazione)
        throw new ErroreApp(409, "conversazione_piena", "Questa conversazione è arrivata al limite. Fai una nuova stima.");

      const ultimaStima = c.messaggi.findLast((m) => m.stima).stima;
      const recenti = c.messaggi
        .filter((m) => m.testo)
        .slice(-LIMITI.cronologia)
        .map((m) => ({ role: m.ruolo === "utente" ? "user" : "assistant", content: m.testo }));
      const { dati, meta } = await generaControllata({
        schema: OutputDomanda,
        nomeSchema: "risposta",
        input: [{ role: "user", content: contestoDomanda(c.capo, soloStima(ultimaStima), oggi()) }, ...recenti, { role: "user", content: messaggio }],
      });
      const nuovo = prezzoNuovoDa(meta.tool) ?? ultimaStima.prezzo_nuovo;
      const stima = { ...soloStima(dati), ...(nuovo && { prezzo_nuovo: nuovo }) };
      await archivio.aggiungiMessaggi(conversationId, [
        { ruolo: "utente", testo: messaggio, stima: null, meta: null },
        { ruolo: "assistente", testo: dati.reply, stima, meta },
      ]);
      return { conversationId, reply: dati.reply, ...stima };
    },

    async rileggi(conversationId, proprietario) {
      const c = await archivio.leggiConversazione(conversationId, proprietario);
      if (!c) throw nonTrovata();
      return { conversationId: c.id, capo: c.capo, messaggi: c.messaggi.map(({ ruolo, testo, stima }) => ({ ruolo, testo, stima })) };
    },

    elenco: async (proprietario) => ({ conversazioni: await archivio.elenco(proprietario) }),
  };
}
