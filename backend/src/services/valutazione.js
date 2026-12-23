import { LIMITI } from "../config.js";
import { ErroreApp } from "../errori.js";
import { contestoDomanda, messaggioAnnuncio, messaggioStima, SYSTEM_ANNUNCIO, SYSTEM_PROMPT, VERSIONE_PROMPT } from "../ai/prompt.js";
import { OutputAnnuncio, OutputDomanda, OutputDomande, OutputStima, ordineValido, problemaNellAnnuncio, problemaNelleDomande, problemaNellaStima } from "../ai/schema.js";
import { brandDiverso, nomeEstraneo, parti, semplice } from "../tools/nomi.js";
import { creaEsecutoreTool } from "../tools/index.js";

const oggi = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
const nonTrovata = () => new ErroreApp(404, "non_trovata", "Non trovo questa conversazione.");
// La domanda sul motivo della vendita la fa sempre l'app: non dipende dal modello.
export const DOMANDA_MOTIVO = { testo: "Come mai lo vendi?", esempio: "Non lo metto più, cambio taglia, regalo doppio…" };

// DTO: cosa esce verso il front end. Restano fuori i dati interni (cosa ha visto il modello, token, strumenti).
const soloStima = ({ suggested_price, range, motivation, selling_tips }) => ({ suggested_price, range, motivation, selling_tips });
const stimaPubblica = (s) =>
  s && {
    ...soloStima(s),
    ...(s.prezzo_nuovo && { prezzo_nuovo: s.prezzo_nuovo }),
    ...(s.avvisi?.length && { avvisi: s.avvisi }),
    ...(s.da_sistemare?.length && { da_sistemare: s.da_sistemare }),
    ...(s.collaborazione && { collaborazione: s.collaborazione }),
    ...(s.ordine_foto && { ordine_foto: s.ordine_foto }),
    ...(s.letto && { letto: s.letto }),
  };
const annuncioPubblico = (a) => a && { titolo: a.titolo, descrizione: a.descrizione, risposte: a.risposte, stile: a.stile ?? null };

// Il prezzo da nuovo trovato dalla ricerca, con la pagina da cui viene.
const prezzoNuovoDa = (tool) => tool.findLast((t) => t.riservato?.prezzo_nuovo)?.riservato.prezzo_nuovo;

// Cosa si può dire di una collaborazione: letta sul capo e trovata sul web, solo trovata sul web, o non trovata.
function statoCollaborazione(brand, letta, tool, partnerLetto) {
  if (parti(brand).length < 2) return null;
  if (letta) return { stato: "confermata", url: letta.url, sito: letta.sito };
  const esiste = tool.findLast((t) => t.nome === "prezzo_da_nuovo" && t.risultato?.collaborazione_esiste !== undefined)?.risultato.collaborazione_esiste;
  if (esiste && partnerLetto) return { stato: "confermata" };
  return { stato: esiste === undefined ? "dichiarata" : esiste ? "esiste" : "non trovata" };
}

// Il modello a volte dubita del brand lo stesso: quell'avviso confonde, perché del brand decide il radar.
const SUL_BRAND = /\b(brand|marchi[oa]?|marca|griff\w*)\b/i;

export function creaServizio({ modello, archivio, prezzoDaNuovo, trascrittore, radar }) {
  const eseguiTool = creaEsecutoreTool(archivio, prezzoDaNuovo);

  // Chiama il modello, controlla il risultato e ritenta una sola volta spiegando cosa non andava.
  async function generaControllata({ input, controlla, istruzioni = SYSTEM_PROMPT, ...richiesta }) {
    const token = { input: 0, output: 0 };
    const toolUsati = [];
    let tentativo = input;
    for (let giro = 1; giro <= 2; giro++) {
      const r = await modello.genera({ ...richiesta, input: tentativo, istruzioni, eseguiTool });
      token.input += r.token.input;
      token.output += r.token.output;
      toolUsati.push(...r.toolUsati);
      if (r.dati?.capo_riconosciuto === false)
        throw new ErroreApp(422, "capo_non_riconosciuto", "Nelle foto non riconosco un capo. Prova con altre foto, ben illuminate.");
      const problema = r.dati ? controlla(r.dati) : "La risposta non rispettava il formato.";
      if (!problema) return { dati: r.dati, meta: { modello: r.modello ?? modello.nome, versione_prompt: VERSIONE_PROMPT, token, tool: toolUsati } };
      tentativo = [...input, { role: "user", content: `La risposta precedente non era valida: ${problema} Riprova.` }];
    }
    throw new ErroreApp(502, "risposta_non_valida", "Non sono riuscito a darti una risposta affidabile. Riprova tra poco.");
  }

  // Cerca sul web se i nomi estranei al brand sono una collaborazione. "muto" = la ricerca non ha risposto, che è diverso da "non c'è".
  async function cercaCollaborazione(brand, nomi) {
    if (!radar || !nomi.length) return { trovata: null, muto: false };
    try {
      return { trovata: await radar.cerca({ brand: parti(brand)[0], nomi_sul_capo: nomi.slice(0, 3) }), muto: false };
    } catch {
      return { trovata: null, muto: true };
    }
  }

  // Cosa c'è scritto sul capo. lette = null se il lettore non risponde: si prosegue, ma lo si dice.
  async function leggiEtichette(foto, brand) {
    const scritte = radar ? await radar.leggi(foto).catch(() => null) : null;
    const nomi = (scritte ?? []).filter((x) => x.tipo === "nome");
    const estranei = nomi.map((x) => ({ ...x, testo: nomeEstraneo(brand, x.testo) })).filter((x) => x.testo);
    // Il partner già dichiarato non è un nome estraneo, ma se si legge sul capo la collaborazione è confermata.
    const [, ...altri] = parti(brand);
    const partner = altri.length ? nomi.filter((x) => !brandDiverso(altri.join(" "), x.testo)) : [];
    return { scritte, nomi, estranei, partner, brandLetto: nomi.some((x) => !brandDiverso(brand, x.testo)) };
  }

  // Il radar propone, chi vende decide.
  function proponi(brand, trovata, letto) {
    const visto = `${parti(brand)[0]} x ${trovata.partner}`.slice(0, LIMITI.brand);
    return new ErroreApp(409, "collaborazione", `Sembra una collaborazione: “${visto}”. Sul capo leggo “${letto}”. È questa?`, { campo: "brand", visto, fonte: { url: trovata.url, sito: trovata.sito } });
  }

  async function leggi(conversationId, proprietario) {
    const c = await archivio.leggiConversazione(conversationId, proprietario);
    if (!c) throw nonTrovata();
    const primaStima = c.messaggi.find((m) => m.stima)?.stima;
    const dettoInChat = c.messaggi.filter((m) => m.ruolo === "utente").map((m) => m.testo);
    return { ...c, dettoInChat, dettagliVisti: primaStima?.dettagli_visti ?? null, daSistemare: primaStima?.da_sistemare ?? [], ultimaStima: c.messaggi.findLast((m) => m.stima)?.stima };
  }

  const azioni = {
    async stima({ foto, azione: _a, categoria_confermata: categoriaOk, brand_confermato: brandOk, ...capo }, proprietario) {
      const { scritte, nomi, estranei, partner, brandLetto } = await leggiEtichette(foto, capo.brand);
      let { trovata, muto } = await cercaCollaborazione(capo.brand, (estranei.length ? estranei : partner).map((x) => x.testo));
      const giaDetta = (t) => !!t && parti(capo.brand).length > 1 && !brandDiverso(parti(capo.brand).slice(1).join(" "), t.partner);
      if (!brandOk && trovata && estranei.length && !giaDetta(trovata)) throw proponi(capo.brand, trovata, estranei[0].testo);
      // Un altro brand si propone solo se è scritto chiaro, il brand dichiarato non si legge e la ricerca ha davvero risposto.
      const certo = estranei.find((x) => x.certa !== false);
      if (!brandOk && !trovata && !muto && certo && !brandLetto && parti(capo.brand).length < 2)
        throw new ErroreApp(409, "brand_diverso", `Hai scritto “${capo.brand}”, ma sul capo leggo “${certo.testo}”. È un altro brand o una collaborazione?`, { campo: "brand", visto: certo.testo, insieme: `${capo.brand} x ${certo.testo}`.slice(0, LIMITI.brand) });

      const immagini = foto.flatMap((f, i) => [{ type: "input_text", text: `Foto ${i + 1}` }, { type: "input_image", image_url: f, detail: "auto" }]);
      const { dati, meta } = await generaControllata({
        schema: OutputStima,
        nomeSchema: "stima",
        controlla: problemaNellaStima,
        input: [{ role: "user", content: [{ type: "input_text", text: messaggioStima(capo, oggi(), scritte ?? [], giaDetta(trovata)) }, ...immagini] }],
      });
      // L'AI dice cosa vede, il codice decide: con una categoria diversa ci si ferma e si chiede a chi vende.
      const vista = dati.categoria_vista;
      if (!categoriaOk && vista && vista !== "non chiara" && vista !== capo.categoria)
        throw new ErroreApp(409, "categoria_diversa", `Hai scelto “${capo.categoria}”, ma nelle foto vedo “${vista}”. Qual è quella giusta?`, { campo: "categoria", visto: vista });
      // Secondo paio d'occhi: se chi stima ha visto un nome sfuggito al lettore, si cerca anche quello.
      const sfuggiti = (dati.nomi_sul_capo ?? []).map((n) => nomeEstraneo(capo.brand, n.slice(0, LIMITI.brand))).filter((n) => n && !estranei.some((x) => semplice(x.testo) === semplice(n)));
      if (!trovata && sfuggiti.length) {
        ({ trovata, muto } = await cercaCollaborazione(capo.brand, sfuggiti));
        if (!brandOk && trovata && !giaDetta(trovata)) throw proponi(capo.brand, trovata, sfuggiti[0]);
      }
      const letti = [...new Map([...nomi.map((x) => x.testo), ...sfuggiti].map((n) => [semplice(n), n])).values()].slice(0, 5);
      const nuovo = prezzoNuovoDa(meta.tool);
      const puliti = (elenco) => (elenco ?? []).filter((a) => a.trim()).slice(0, 3);
      const avvisi = puliti(
        [
          muto && !partner.length && `Sul capo leggo anche “${estranei[0]?.testo ?? sfuggiti[0]}”: potrebbe essere una collaborazione, ma ora la ricerca non risponde. Riprova tra poco.`,
          radar && !scritte && "Ora non riesco a leggere le etichette: se è una collaborazione, indicala tu con Modifica.",
          ...(dati.avvisi ?? []).filter((a) => !SUL_BRAND.test(a)),
        ].filter(Boolean),
      );
      const collaborazione = statoCollaborazione(capo.brand, giaDetta(trovata) && trovata, meta.tool, partner.length > 0);
      const ordine = ordineValido(dati.ordine_foto, foto.length);
      const da_sistemare = (dati.da_sistemare ?? []).filter((x) => x.cosa.trim()).slice(0, 3);
      // Le foto non si salvano. Resta la descrizione oggettiva di cosa mostravano, che serve per l'annuncio.
      const stima = { ...soloStima(dati), dettagli_visti: dati.dettagli_visti.slice(0, 600), avvisi, da_sistemare, ...(nuovo && { prezzo_nuovo: nuovo }), ...(collaborazione && { collaborazione }), ...(scritte && { letto: letti }), ...(ordine && { ordine_foto: { ordine, motivo: dati.motivo_ordine.trim().slice(0, 200) } }) };
      const conversationId = await archivio.creaConversazione({ proprietario, capo, messaggi: [{ ruolo: "assistente", testo: null, stima, meta }] });
      return { conversationId, ...stimaPubblica(stima) };
    },

    async domanda({ conversationId, messaggio }, proprietario) {
      const c = await leggi(conversationId, proprietario);
      if (c.messaggi.filter((m) => m.ruolo === "utente").length >= LIMITI.messaggiPerConversazione)
        throw new ErroreApp(409, "conversazione_piena", "Questa conversazione è arrivata al limite. Fai una nuova stima.");
      const recenti = c.messaggi
        .filter((m) => m.testo)
        .slice(-LIMITI.cronologia)
        .map((m) => ({ role: m.ruolo === "utente" ? "user" : "assistant", content: m.testo }));
      const { dati, meta } = await generaControllata({
        schema: OutputDomanda,
        nomeSchema: "risposta",
        controlla: problemaNellaStima,
        input: [{ role: "user", content: contestoDomanda(c.capo, c.dettagliVisti, soloStima(c.ultimaStima), oggi()) }, ...recenti, { role: "user", content: messaggio }],
      });
      const reply = dati.reply.replace(/\*\*(.+?)\*\*/g, "$1"); // la chat mostra testo semplice
      const nuovo = prezzoNuovoDa(meta.tool) ?? c.ultimaStima.prezzo_nuovo;
      const { avvisi = [], da_sistemare = [], collaborazione, ordine_foto, letto } = c.ultimaStima; // cose viste nelle foto: non cambiano con le domande
      const stima = { ...soloStima(dati), avvisi, da_sistemare, ...(collaborazione && { collaborazione }), ...(ordine_foto && { ordine_foto }), ...(letto && { letto }), ...(nuovo && { prezzo_nuovo: nuovo }) };
      await archivio.aggiungiMessaggi(conversationId, [
        { ruolo: "utente", testo: messaggio, stima: null, meta: null },
        { ruolo: "assistente", testo: reply, stima, meta },
      ]);
      return { conversationId, reply, ...stimaPubblica(stima) };
    },

    // Le domande per l'annuncio: le sceglie il modello in base al capo, più quella fissa sul motivo della vendita.
    async domande({ conversationId }, proprietario) {
      const c = await leggi(conversationId, proprietario);
      const { dati } = await generaControllata({
        istruzioni: SYSTEM_ANNUNCIO,
        tool: [],
        schema: OutputDomande,
        nomeSchema: "domande",
        controlla: problemaNelleDomande,
        input: [{ role: "user", content: messaggioAnnuncio("domande", { capo: c.capo, dettagliVisti: c.dettagliVisti, daSistemare: c.daSistemare, dettoInChat: c.dettoInChat }) }],
      });
      return { conversationId, domande: [...dati.domande.map(({ testo, esempio }) => ({ testo, esempio })), DOMANDA_MOTIVO] };
    },

    // Scrive l'annuncio, o lo riscrive seguendo una richiesta di stile ("più professionale", "più breve").
    async annuncio({ conversationId, risposte, stile }, proprietario) {
      const c = await leggi(conversationId, proprietario);
      const fatti = c.messaggi.filter((m) => m.annuncio);
      if (fatti.length >= LIMITI.annunciPerConversazione)
        throw new ErroreApp(409, "troppi_annunci", "Hai già scritto molti annunci per questo capo. Copia quello che ti piace di più.");
      const precedente = stile ? fatti.at(-1)?.annuncio : undefined;
      if (stile && !precedente) throw new ErroreApp(400, "dati_non_validi", "Prima scrivi l'annuncio, poi puoi chiedere di modificarlo.");
      const daUsare = risposte.filter((r) => r.risposta);
      const scritto = [...daUsare.map((r) => r.risposta), ...c.dettoInChat, stile, precedente?.descrizione].join(" ");
      const { dati, meta } = await generaControllata({
        istruzioni: SYSTEM_ANNUNCIO,
        tool: [],
        schema: OutputAnnuncio,
        nomeSchema: "annuncio",
        controlla: (d) => problemaNellAnnuncio(d, scritto, { precedente: precedente?.descrizione, stile }),
        input: [
          {
            role: "user",
            content: messaggioAnnuncio("annuncio", {
              capo: c.capo,
              dettagliVisti: c.dettagliVisti,
              daSistemare: c.daSistemare,
              dettoInChat: c.dettoInChat,
              risposte: daUsare,
              precedente: precedente && { titolo: precedente.titolo, descrizione: precedente.descrizione },
              stile,
            }),
          },
        ],
      });
      const annuncio = { titolo: dati.titolo.trim(), descrizione: dati.descrizione.trim(), risposte: daUsare, ...(stile && { stile }) };
      await archivio.aggiungiMessaggi(conversationId, [{ ruolo: "assistente", testo: null, stima: null, annuncio, meta }]);
      return { conversationId, annuncio: annuncioPubblico(annuncio) };
    },

    async trascrivi({ audio }) {
      if (!trascrittore) throw new ErroreApp(503, "voce_non_disponibile", "La dettatura non è disponibile. Scrivi la risposta.");
      const testo = await trascrittore.trascrivi(audio);
      if (!testo) throw new ErroreApp(422, "voce_vuota", "Non ho sentito nulla. Riprova parlando più vicino al microfono.");
      return { testo };
    },
  };

  return {
    esegui: (richiesta, proprietario) => azioni[richiesta.azione](richiesta, proprietario),

    async rileggi(conversationId, proprietario) {
      const c = await leggi(conversationId, proprietario);
      return {
        conversationId: c.id,
        capo: c.capo,
        messaggi: c.messaggi.map(({ ruolo, testo, stima, annuncio }) => ({ ruolo, testo, stima: stimaPubblica(stima) ?? null, annuncio: annuncioPubblico(annuncio) ?? null })),
      };
    },

    elenco: async (proprietario) => ({ conversazioni: await archivio.elenco(proprietario) }),
  };
}
