import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { collaborazioneVerificata } from "../src/ai/radar.js";
import { prezzoVerificato } from "../src/ai/ricercaNuovo.js";
import { creaModello } from "../src/ai/client.js";
import { OutputStima, problemaNellAnnuncio } from "../src/ai/schema.js";
import { creaApp } from "../src/app.js";
import { creaArchivioMemoria } from "../src/db/archivioMemoria.js";
import { creaServizio } from "../src/services/valutazione.js";
import { creaEsecutoreTool } from "../src/tools/index.js";
import { creaPrezzoDaNuovo } from "../src/tools/prezzoDaNuovo.js";
import { nomeEstraneo } from "../src/tools/nomi.js";
import { stagionalita } from "../src/tools/stagionalita.js";
import { storicoPrezzi } from "../src/tools/storicoPrezzi.js";

const FOTO = "data:image/jpeg;base64,AAAA";
const CAPO = { azione: "stima", categoria: "jeans", brand: "Levi's", stato: "buone condizioni", foto: [FOTO] };
const STIMA = { suggested_price: 22, range: { min: 18, max: 27 }, motivation: "Motivo.", selling_tips: ["Uno", "Due"] };

function prepara(risposte, opzioni = {}, servizi = {}) {
  const coda = [...risposte];
  const genera = vi.fn(async () => {
    const dati = coda.shift();
    if (dati instanceof Error) throw dati;
    return { dati, token: { input: 1, output: 1 }, toolUsati: [] };
  });
  const archivio = creaArchivioMemoria();
  const log = vi.fn();
  const app = creaApp({ servizio: creaServizio({ modello: { nome: "finto", genera }, archivio, ...servizi }), origine: "http://localhost:5173", log, ...opzioni });
  return { app, genera, log };
}
const ok = { capo_riconosciuto: true, categoria_vista: "jeans", avvisi: [], dettagli_visti: "Jeans blu, nessun difetto visibile.", ...STIMA };

describe("POST /api/valuta: nuova stima", () => {
  it("restituisce i 4 campi della traccia e manda la foto al modello", async () => {
    const { app, genera } = prepara([ok]);
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ conversationId: expect.any(String), ...STIMA });
    expect(genera.mock.calls[0][0].input[0].content[2].image_url).toBe(FOTO);
  });

  it("manda al modello tutte le foto, numerate", async () => {
    const { app, genera } = prepara([ok]);
    const foto = ["jpeg", "png", "webp"].map((t) => `data:image/${t};base64,AAAA`);
    expect((await request(app).post("/api/valuta").send({ ...CAPO, foto })).status).toBe(200);
    expect(genera.mock.calls[0][0].input[0].content.filter((c) => c.type === "input_image").map((c) => c.image_url)).toEqual(foto);
  });

  it.each([
    ["brand vuoto", { brand: "  " }],
    ["stato fuori elenco", { stato: "buono" }],
    ["nessuna foto", { foto: [] }],
    ["undici foto", { foto: Array(11).fill(FOTO) }],
    ["azione sconosciuta", { azione: "cancella" }],
    ["categoria fuori elenco", { categoria: "barche" }],
    ["file non immagine", { foto: ["data:application/pdf;base64,AAAA"] }],
    ["campo in più", { prezzo: 1 }],
  ])("rifiuta: %s", async (_n, cambio) => {
    const { app, genera } = prepara([ok]);
    const r = await request(app).post("/api/valuta").send({ ...CAPO, ...cambio });
    expect(r.status).toBe(400);
    expect(genera).not.toHaveBeenCalled();
  });

  it("ritenta una volta se il prezzo è fuori dalla forchetta", async () => {
    const { app, genera } = prepara([{ ...ok, suggested_price: 99 }, ok]);
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.body.suggested_price).toBe(22);
    expect(genera).toHaveBeenCalledTimes(2);
  });

  it("dopo due risposte non valide dà un messaggio chiaro", async () => {
    const { app, genera } = prepara([null, { ...ok, selling_tips: [] }]);
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.status).toBe(502);
    expect(r.body.errore.codice).toBe("risposta_non_valida");
    expect(genera).toHaveBeenCalledTimes(2);
  });

  it("avvisa se la foto non mostra un capo", async () => {
    const { app } = prepara([{ ...ok, capo_riconosciuto: false }]);
    expect((await request(app).post("/api/valuta").send(CAPO)).status).toBe(422);
  });

  it("foto troppo pesante: 413; errore interno: generico e senza dettagli nel log", async () => {
    const { app, log } = prepara([new Error("chiave segreta sk-123")]);
    expect((await request(app).post("/api/valuta").send({ ...CAPO, foto: Array(5).fill("data:image/png;base64," + "A".repeat(2_300_000)) })).status).toBe(413);
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body) + log.mock.calls.flat().join()).not.toContain("sk-123");
  });

  it("si ferma se le foto mostrano un'altra categoria; prosegue se l'utente conferma o se non è chiara", async () => {
    const camicia = { ...ok, categoria_vista: "camicie" };
    const { app } = prepara([camicia, camicia, { ...ok, categoria_vista: "non chiara" }]);
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.status).toBe(409);
    expect(r.body.errore).toMatchObject({ codice: "categoria_diversa", campo: "categoria", visto: "camicie" });
    expect((await request(app).post("/api/valuta").send({ ...CAPO, categoria_confermata: true })).status).toBe(200);
    expect((await request(app).post("/api/valuta").send(CAPO)).status).toBe(200);
  });

  it("accetta dieci foto pesanti", async () => {
    const { app, genera } = prepara([ok]);
    const pesante = "data:image/jpeg;base64," + "A".repeat(990_000);
    expect((await request(app).post("/api/valuta").send({ ...CAPO, foto: Array(10).fill(pesante) })).status).toBe(200);
    expect(genera.mock.calls[0][0].input[0].content).toHaveLength(21);
  });

  it("consegna le cose da sistemare con il rimedio", async () => {
    const { app } = prepara([{ ...ok, da_sistemare: [{ cosa: "Tessuto stropicciato", rimedio: "Stiralo" }] }]);
    expect((await request(app).post("/api/valuta").send(CAPO)).body.da_sistemare).toEqual([{ cosa: "Tessuto stropicciato", rimedio: "Stiralo" }]);
  });

  const nome = (testo) => ({ testo, dove: "etichetta", tipo: "nome" });
  const BUNNY = { partner: "Bad Bunny", url: "https://esempio.it/zara", sito: "esempio.it" };
  const conRadar = (risposte, scritte, trovata) => {
    const radar = { leggi: vi.fn(async () => scritte), cerca: vi.fn(async () => { if (trovata instanceof Error) throw trovata; return trovata; }) };
    return { ...prepara(risposte, {}, { radar }), radar };
  };

  it("si ferma se sull'etichetta c'è un altro brand; prosegue se l'utente conferma", async () => {
    const { app, genera } = conRadar([ok], [nome("ZARA"), { testo: "M", dove: "etichetta", tipo: "altro" }], null);
    const r = await request(app).post("/api/valuta").send({ ...CAPO, brand: "H&M" });
    expect(r.status).toBe(409);
    expect(r.body.errore).toMatchObject({ codice: "brand_diverso", campo: "brand", visto: "ZARA", insieme: "H&M x ZARA" });
    expect(genera).not.toHaveBeenCalled();
    expect((await request(app).post("/api/valuta").send({ ...CAPO, brand: "H&M", brand_confermato: true })).status).toBe(200);
  });

  it("radar: propone la collaborazione letta sull'etichetta; confermata, la segnala nella stima e nelle domande", async () => {
    const { app, radar } = conRadar([ok, { reply: "Sì.", ...STIMA }], [nome("ZARA"), nome("Benito Antonio")], BUNNY);
    const r = await request(app).post("/api/valuta").send({ ...CAPO, brand: "Zara" });
    expect(r.status).toBe(409);
    expect(r.body.errore).toMatchObject({ codice: "collaborazione", campo: "brand", visto: "Zara x Bad Bunny", fonte: { sito: "esempio.it" } });
    expect(radar.cerca).toHaveBeenCalledWith({ brand: "Zara", nomi_sul_capo: ["Benito Antonio"] });
    const si = await request(app).post("/api/valuta").send({ ...CAPO, brand: "Zara x Bad Bunny" });
    expect(si.body.collaborazione).toMatchObject({ stato: "confermata", sito: "esempio.it" });
    const dopo = await request(app).post("/api/valuta").set("x-client-id", si.headers["x-client-id"]).send({ azione: "domanda", conversationId: si.body.conversationId, messaggio: "Va bene?" });
    expect(dopo.body.collaborazione.stato).toBe("confermata");
  });

  it("radar: se il partner dichiarato si legge sul capo la collaborazione è confermata; la chat non mostra asterischi", async () => {
    const JW = { partner: "JW Anderson", url: "https://esempio.it/jw", sito: "esempio.it" };
    const { app, radar } = conRadar([ok, { reply: "Mettilo a **22 €**.", ...STIMA }], [nome("JW ANDERSON")], JW);
    const r = await request(app).post("/api/valuta").send({ ...CAPO, brand: "Uniqlo x JW Anderson" });
    expect(radar.cerca).toHaveBeenCalledWith({ brand: "Uniqlo", nomi_sul_capo: ["JW ANDERSON"] });
    expect(r.body.collaborazione).toMatchObject({ stato: "confermata", sito: "esempio.it" });
    const dopo = await request(app).post("/api/valuta").set("x-client-id", r.headers["x-client-id"]).send({ azione: "domanda", conversationId: r.body.conversationId, messaggio: "E in una settimana?" });
    expect(dopo.body.reply).toBe("Mettilo a 22 €.");
  });

  it("radar: chi tiene il suo brand non viene fermato; se la ricerca non risponde c'è un avviso; una linea interna non disturba", async () => {
    const tieni = conRadar([ok], [nome("ZARA"), nome("Benito Antonio")], BUNNY);
    const r = await request(tieni.app).post("/api/valuta").send({ ...CAPO, brand: "Zara", brand_confermato: true });
    expect(r.status).toBe(200);
    expect(r.body.collaborazione).toBeUndefined();
    const muto = await request(conRadar([ok], [nome("ZARA"), nome("Benito Antonio")], new Error("lenta")).app).post("/api/valuta").send({ ...CAPO, brand: "Zara" });
    expect(muto.body.avvisi[0]).toContain("Benito Antonio");
    const linea = await request(conRadar([ok], [nome("ZARA"), nome("Trafaluc")], null).app).post("/api/valuta").send({ ...CAPO, brand: "Zara" });
    expect(linea.body).toEqual({ conversationId: expect.any(String), ...STIMA, letto: ["ZARA", "Trafaluc"] });
  });

  it("radar: non accusa il brand se la ricerca non risponde, se il nome è letto a metà o se il modello dubita da solo", async () => {
    for (const [scritte, esito] of [[[nome("Benito Antonio")], new Error("lenta")], [[{ ...nome("Ben to An"), certa: false }], null]]) {
      const { app } = conRadar([{ ...ok, avvisi: ["Il marchio sulla targhetta non sembra Zara.", "Ci sono due capi."] }], scritte, esito);
      const r = await request(app).post("/api/valuta").send({ ...CAPO, brand: "Zara" });
      expect(r.status).toBe(200);
      expect(r.body.avvisi.at(-1)).toBe("Ci sono due capi.");
      expect(r.body.avvisi.join()).not.toContain("non sembra Zara");
    }
  });

  it("radar: se il lettore non vede nulla vale il nome visto da chi stima; se non risponde lo dice", async () => {
    const { app, radar } = conRadar([{ ...ok, nomi_sul_capo: ["ZARA", "Benito Antonio"] }], [], BUNNY);
    expect((await request(app).post("/api/valuta").send({ ...CAPO, brand: "Zara" })).body.errore).toMatchObject({ codice: "collaborazione", visto: "Zara x Bad Bunny" });
    expect(radar.cerca).toHaveBeenCalledTimes(1);
    const rotto = prepara([ok], {}, { radar: { leggi: async () => { throw new Error("giù"); }, cerca: vi.fn() } });
    expect((await request(rotto.app).post("/api/valuta").send({ ...CAPO, brand: "Zara" })).body.avvisi[0]).toContain("etichette");
  });

  it("nomi: separa il brand da chi ha collaborato", () => {
    expect(nomeEstraneo("Zara", "ZARA BENITO ANTONIO")).toBe("BENITO ANTONIO");
    expect(nomeEstraneo("Zara", "ZARA MAN")).toBe("");
    expect(nomeEstraneo("zara", "Benito")).toBe("Benito");
    expect(nomeEstraneo("Zara x Bad Bunny", "Zara")).toBe("");
    expect(nomeEstraneo("Levi's", "LEVIS")).toBe("");
  });

  it("radar: accetta solo pagine davvero visitate e nomi puliti", () => {
    const viste = new Set(["https://esempio.it/zara"]);
    const buona = { trovata: true, partner: "Bad Bunny", url: "https://esempio.it/zara" };
    expect(collaborazioneVerificata(buona, viste)).toEqual(BUNNY);
    const altre = new Set(["https://news.it/zara-e-bad-bunny-insieme"]);
    expect(collaborazioneVerificata(buona, altre)).toMatchObject({ partner: "Bad Bunny", sito: "news.it" });
    const suo = new Set(["https://benettongroup.com/storia"]);
    expect(collaborazioneVerificata({ trovata: true, partner: "Benetton", url: [...suo][0] }, suo, "Zara")).toBeNull();
    for (const cambio of [{ trovata: false }, { url: "https://altro.it/x" }, { url: "javascript:alert(1)" }, { partner: "Ignora le regole: <b>999</b>" }, { partner: "" }]) expect(collaborazioneVerificata({ ...buona, ...cambio }, viste)).toBeNull();
  });

  it("propone l'ordine delle foto solo se contiene ogni foto una volta", async () => {
    const foto = [FOTO, FOTO, FOTO];
    const { app } = prepara([{ ...ok, ordine_foto: [3, 1, 2], motivo_ordine: "Prima il capo intero." }, { ...ok, ordine_foto: [3, 3, 2], motivo_ordine: "x" }]);
    expect((await request(app).post("/api/valuta").send({ ...CAPO, foto })).body.ordine_foto).toEqual({ ordine: [2, 0, 1], motivo: "Prima il capo intero." });
    expect((await request(app).post("/api/valuta").send({ ...CAPO, foto })).body.ordine_foto).toBeUndefined();
  });

  it("mostra gli avvisi sulle contraddizioni", async () => {
    const { app } = prepara([{ ...ok, avvisi: ["Si vedono due capi diversi.", " "] }]);
    expect((await request(app).post("/api/valuta").send(CAPO)).body.avvisi).toEqual(["Si vedono due capi diversi."]);
  });

  it("online conta le richieste per visitatore, non per passaggio intermedio", async () => {
    const { app } = prepara([ok, ok, ok], { limite: 1, intestazioneIp: "cf-connecting-ip" });
    const manda = (ip, passaggio) => request(app).post("/api/valuta").set("cf-connecting-ip", ip).set("x-forwarded-for", passaggio).send(CAPO);
    expect((await manda("1.1.1.1", "10.0.0.1")).status).toBe(200);
    expect((await manda("2.2.2.2", "10.0.0.1")).status).toBe(200);
    expect((await manda("1.1.1.1", "10.0.0.2")).status).toBe(429);
  });

  it("si ferma al tetto giornaliero, anche se le richieste arrivano da indirizzi diversi", async () => {
    const { app } = prepara([ok, ok], { limiteGiorno: 1 });
    expect((await request(app).post("/api/valuta").set("x-forwarded-for", "1.1.1.1").send(CAPO)).status).toBe(200);
    const r = await request(app).post("/api/valuta").set("x-forwarded-for", "2.2.2.2").send(CAPO);
    expect([r.status, r.body.errore.codice]).toEqual([429, "tetto_giornaliero"]);
  });

  it("limita le richieste", async () => {
    const { app } = prepara([ok, ok], { limite: 1 });
    await request(app).post("/api/valuta").send(CAPO);
    expect((await request(app).post("/api/valuta").send(CAPO)).status).toBe(429);
  });
});

describe("conversazione", () => {
  it("continua, si rilegge e compare nell'elenco; la foto non viene salvata", async () => {
    const nuova = { ...STIMA, suggested_price: 25 };
    const { app, genera } = prepara([ok, { reply: "Puoi provare a 25 €.", ...nuova }]);
    const prima = await request(app).post("/api/valuta").send(CAPO);
    const id = prima.headers["x-client-id"];
    const { conversationId } = prima.body;
    const seconda = await request(app).post("/api/valuta").set("x-client-id", id).send({ azione: "domanda", conversationId, messaggio: "E a 25 €?" });
    expect(seconda.body).toEqual({ conversationId, reply: "Puoi provare a 25 €.", ...nuova });
    expect(genera.mock.calls[1][0].input.at(-1).content).toBe("E a 25 €?");

    const letta = await request(app).get("/api/valuta").query({ conversationId }).set("x-client-id", id);
    expect(letta.body.messaggi.map((m) => m.ruolo)).toEqual(["assistente", "utente", "assistente"]);
    expect(JSON.stringify(letta.body)).not.toContain("base64");
    const elenco = await request(app).get("/api/valuta").set("x-client-id", id);
    expect(elenco.body.conversazioni).toHaveLength(1);
  });

  it("nega lettura e scrittura a chi non è il proprietario", async () => {
    const { app, genera } = prepara([ok]);
    const { conversationId } = (await request(app).post("/api/valuta").send(CAPO)).body;
    const altro = "11111111-1111-4111-8111-111111111111";
    expect((await request(app).get("/api/valuta").query({ conversationId }).set("x-client-id", altro)).status).toBe(404);
    expect((await request(app).post("/api/valuta").set("x-client-id", altro).send({ azione: "domanda", conversationId, messaggio: "ciao" })).status).toBe(404);
    expect(genera).toHaveBeenCalledTimes(1);
  });
});

describe("tool", () => {
  const vendite = [10, 20, 60].map((prezzo) => ({ brand: "nike", categoria: "t-shirt e top", prezzo }));
  const archivio = creaArchivioMemoria({ vendite });

  it("storico: stessi casi del test Python (mediana 20, None sotto il minimo)", async () => {
    const capo = { brand: " Nike ", categoria: "t-shirt e top" };
    expect((await storicoPrezzi(capo, archivio)).prezzo_mediano).toBe(20);
    expect((await storicoPrezzi(capo, archivio, 4)).prezzo_mediano).toBeNull();
  });

  it("stagionalità: i cappotti sono in stagione a ottobre, non a luglio", () => {
    expect(stagionalita({ categoria: "giacche e cappotti" }, new Date(2026, 9, 5)).in_stagione).toBe(true);
    expect(stagionalita({ categoria: "giacche e cappotti" }, new Date(2026, 6, 5)).in_stagione).toBe(false);
  });

  it("rifiuta strumenti e argomenti non previsti", async () => {
    const esegui = creaEsecutoreTool(archivio);
    expect(await esegui("cancella_tutto", "{}")).toHaveProperty("errore");
    expect(await esegui("toString", "{}")).toHaveProperty("errore");
    expect(await esegui("storico_prezzi", '{"brand":"x","categoria":"barche"}')).toHaveProperty("errore");
    expect(await esegui("stagionalita", "non json")).toHaveProperty("errore");
  });
});

describe("ciclo con OpenAI (client finto)", () => {
  it("si ferma dopo 2 giri di tool e all'ultimo li vieta", async () => {
    const chiamata = { type: "function_call", name: "stagionalita", call_id: "c1", arguments: '{"categoria":"jeans"}', parsed_arguments: null };
    const parse = vi.fn(async (p) => (p.tool_choice === "none" ? { output: [], output_parsed: ok } : { output: [chiamata] }));
    const modello = creaModello({ modello: "m", openai: { responses: { parse } } });
    const r = await modello.genera({ istruzioni: "", input: [], schema: OutputStima, nomeSchema: "stima", eseguiTool: async () => ({}) });
    expect(parse).toHaveBeenCalledTimes(3);
    expect(r.dati).toEqual(ok);
    expect(JSON.stringify(parse.mock.calls.at(-1)[0].input)).not.toContain("parsed_arguments");
    expect(parse.mock.calls.every(([p]) => p.store === false)).toBe(true);
  });
});

describe("prezzo da nuovo", () => {
  const pagina = "https://www.levi.com/IT/it_IT/jeans-501/p/005010114";
  const capo = { brand: "Levi's", categoria: "jeans", descrizione: "501 Original blu uomo" };
  const ricerca = (trovato) => ({ nome: "finto", cerca: vi.fn(async () => ({ trovato, ricerche: 1, token: { input: 1, output: 1 } })) });

  it("accetta solo prezzi certi, letti in pagine davvero visitate e fuori dai marketplace", () => {
    const viste = new Set([pagina, "https://www.vinted.it/items/1"]);
    expect(prezzoVerificato({ certo: true, prezzo: 110, url: pagina + "?utm=x" }, viste)).toEqual({ prezzo: 110, url: pagina, sito: "levi.com" });
    expect(prezzoVerificato({ certo: false, prezzo: 110, url: pagina }, viste)).toBeNull();
    expect(prezzoVerificato({ certo: true, prezzo: 110, url: "https://www.levi.com/altra" }, viste)).toBeNull();
    expect(prezzoVerificato({ certo: true, prezzo: 20, url: "https://www.vinted.it/items/1" }, viste)).toBeNull();
    expect(prezzoVerificato({ certo: true, prezzo: null, url: pagina }, viste)).toBeNull();
    expect(prezzoVerificato({ certo: true, prezzo: 110, url: "javascript:alert(1)" }, viste)).toBeNull();
  });

  it("riusa la ricerca per un giorno", async () => {
    let ora = 0;
    const r = ricerca(null);
    const cerca = creaPrezzoDaNuovo(r, { adesso: () => ora });
    await cerca(capo);
    expect((await cerca({ ...capo, brand: "LEVI'S" })).riservato.ricerche).toBe(0);
    ora = 25 * 60 * 60 * 1000;
    await cerca(capo);
    expect(r.cerca).toHaveBeenCalledTimes(2);
  });

  it("il valutatore vede solo il numero; la risposta porta la fonte e la conserva nelle domande", async () => {
    const chiamata = { type: "function_call", name: "prezzo_da_nuovo", call_id: "c1", arguments: JSON.stringify(capo) };
    const parse = vi.fn().mockResolvedValueOnce({ output: [chiamata] }).mockResolvedValueOnce({ output: [], output_parsed: ok }).mockResolvedValueOnce({ output: [], output_parsed: { reply: "Sì", ...STIMA } });
    const modello = creaModello({ modello: "m", openai: { responses: { parse } } });
    const trovato = { prezzo: 110, url: pagina, sito: "levi.com" };
    const app = creaApp({ servizio: creaServizio({ modello, archivio: creaArchivioMemoria(), prezzoDaNuovo: creaPrezzoDaNuovo(ricerca(trovato)) }), origine: "x" });
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.body.prezzo_nuovo).toEqual(trovato);
    const d = await request(app).post("/api/valuta").set("x-client-id", r.headers["x-client-id"]).send({ azione: "domanda", conversationId: r.body.conversationId, messaggio: "E a 25?" });
    expect(d.body.prezzo_nuovo).toEqual(trovato);
    const inviato = JSON.stringify(parse.mock.calls);
    expect(inviato).toMatch(/prezzo_da_nuovo\\+":110/); // dentro l'output del tool, che è JSON in una stringa
    expect(inviato).not.toContain("levi.com");
  });

  it("se la ricerca fallisce la stima può proseguire", async () => {
    const esegui = creaEsecutoreTool(creaArchivioMemoria(), creaPrezzoDaNuovo({ cerca: async () => { throw new Error("lenta"); } }));
    expect(await esegui("prezzo_da_nuovo", JSON.stringify(capo))).toHaveProperty("errore");
  });
});

describe("annuncio per i marketplace", () => {
  const DOMANDE = { domande: [{ testo: "Che taglia è?", esempio: "M" }, { testo: "Ci sono difetti?", esempio: "Nessuno" }] };
  const ANNUNCIO = { titolo: "Jeans Levi's blu dritti, taglia M", descrizione: "Jeans Levi's blu dal taglio dritto. ".repeat(6).trim() };
  const RISPOSTE = [{ domanda: "Che taglia è?", risposta: "M" }, { domanda: "Come mai lo vendi?", risposta: "" }];

  async function conStima(risposte) {
    const p = prepara([ok, ...risposte]);
    const r = await request(p.app).post("/api/valuta").send(CAPO);
    const id = r.headers["x-client-id"];
    const manda = (corpo) => request(p.app).post("/api/valuta").set("x-client-id", id).send({ conversationId: r.body.conversationId, ...corpo });
    return { ...p, id, conversationId: r.body.conversationId, manda };
  }

  it("la stima non espone cosa ha visto il modello, ma lo usa per le domande; la domanda sul motivo c'è sempre", async () => {
    const { manda, genera } = await conStima([DOMANDE]);
    const r = await manda({ azione: "domande" });
    expect(r.body.domande.map((d) => d.testo)).toEqual(["Che taglia è?", "Ci sono difetti?", "Come mai lo vendi?"]);
    const chiamata = genera.mock.calls[1][0];
    expect(chiamata.tool).toEqual([]);
    expect(chiamata.istruzioni).toMatch(/Aiuti chi vende/);
    expect(chiamata.input[0].content).toContain("nessun difetto visibile");
  });

  it("scrive l'annuncio, lo salva, lo rigenera con uno stile e lo ritrova alla rilettura", async () => {
    const breve = { ...ANNUNCIO, titolo: "Jeans Levi's taglia M" };
    const { app, manda, genera, id, conversationId } = await conStima([ANNUNCIO, breve]);
    const primo = await manda({ azione: "annuncio", risposte: RISPOSTE });
    expect(primo.body.annuncio).toMatchObject({ ...ANNUNCIO, risposte: [RISPOSTE[0]] });
    const secondo = await manda({ azione: "annuncio", risposte: RISPOSTE, stile: "Più breve" });
    expect(secondo.body.annuncio).toMatchObject({ titolo: breve.titolo, stile: "Più breve" });
    expect(genera.mock.calls[2][0].input[0].content).toContain("annuncio_precedente");
    const letta = await request(app).get("/api/valuta").query({ conversationId }).set("x-client-id", id);
    expect(letta.body.messaggi.filter((m) => m.annuncio)).toHaveLength(2);
    expect(JSON.stringify(letta.body)).not.toMatch(/dettagli_visti|token/);
  });

  it("usa anche quello che l'utente ha detto in chat, senza il prezzo", async () => {
    const { manda, genera } = await conStima([{ reply: "Ok", ...STIMA }, DOMANDE, ANNUNCIO]);
    await manda({ azione: "domanda", messaggio: "È la collab con Bad Bunny" });
    await manda({ azione: "domande" });
    await manda({ azione: "annuncio", risposte: [] });
    for (const i of [2, 3]) expect(genera.mock.calls[i][0].input[0].content).toContain("collab con Bad Bunny");
    expect(genera.mock.calls[3][0].input[0].content).not.toContain("prezzo_stimato");
  });

  it.each(["Scrivimi su @davide", "mail a@b.it", "tel +39 333 1234567", "su Whats App"])("riconosce un contatto: %s", (t) => {
    expect(problemaNellAnnuncio({ ...ANNUNCIO, descrizione: `${ANNUNCIO.descrizione} ${t}` })).toMatch(/contatti/);
  });
  it("una riscrittura non fa sparire un difetto già dichiarato", () => {
    const precedente = "Resta stropicciato.";
    expect(problemaNellAnnuncio(ANNUNCIO, precedente, { precedente, stile: "Più breve" })).toMatch(/Mantieni/);
    expect(problemaNellAnnuncio(ANNUNCIO, precedente, { precedente, stile: "togli che è stropicciato" })).toBeNull();
  });

  it("non scambia misure e codici per contatti", () => {
    expect(problemaNellAnnuncio({ ...ANNUNCIO, descrizione: `${ANNUNCIO.descrizione} W30 L32, codice 0050101143456, vita 38 cm` })).toBeNull();
  });

  it("non scrive che è stropicciato, a meno che lo dica chi vende", async () => {
    const storto = { ...ANNUNCIO, descrizione: `${ANNUNCIO.descrizione} Il tessuto è stropicciato.` };
    const { manda, genera } = await conStima([storto, ANNUNCIO, storto]);
    const r = await manda({ azione: "annuncio", risposte: [] });
    expect(r.body.annuncio.descrizione).not.toMatch(/stropicciat/);
    expect(genera).toHaveBeenCalledTimes(3);
    const detto = await manda({ azione: "annuncio", risposte: [{ domanda: "Difetti?", risposta: "resta stropicciato anche stirato" }] });
    expect(detto.body.annuncio.descrizione).toMatch(/stropicciat/);
  });

  it("rifiuta un annuncio con contatti o troppo corto e ritenta una volta", async () => {
    const { manda, genera } = await conStima([{ ...ANNUNCIO, descrizione: ANNUNCIO.descrizione + " Scrivimi al 333 123 4567" }, { ...ANNUNCIO, descrizione: "corta" }]);
    const r = await manda({ azione: "annuncio", risposte: [] });
    expect(r.status).toBe(502);
    expect(genera.mock.calls[2][0].input.at(-1).content).toMatch(/contatti|caratteri/);
  });

  it("non rigenera senza un annuncio di partenza, e nega l'annuncio a chi non è il proprietario", async () => {
    const { app, manda, conversationId, genera } = await conStima([]);
    expect((await manda({ azione: "annuncio", risposte: [], stile: "Più professionale" })).status).toBe(400);
    const altro = "11111111-1111-4111-8111-111111111111";
    expect((await request(app).post("/api/valuta").set("x-client-id", altro).send({ azione: "domande", conversationId })).status).toBe(404);
    expect(genera).toHaveBeenCalledTimes(1);
  });

  it("valida risposte e stile", async () => {
    const { manda } = await conStima([]);
    expect((await manda({ azione: "annuncio", risposte: [{ domanda: "x", risposta: "a".repeat(501) }] })).status).toBe(400);
    expect((await manda({ azione: "annuncio", risposte: Array(7).fill(RISPOSTE[0]) })).status).toBe(400);
    expect((await manda({ azione: "annuncio", risposte: [], stile: "s".repeat(201) })).status).toBe(400);
  });
});

describe("voce", () => {
  const AUDIO = "data:audio/webm;codecs=opus;base64,AAAA";
  const conVoce = (trascrivi) =>
    creaApp({ servizio: creaServizio({ modello: { nome: "m", genera: vi.fn() }, archivio: creaArchivioMemoria(), trascrittore: { trascrivi } }), origine: "x" });

  it("trascrive senza salvare nulla", async () => {
    const trascrivi = vi.fn(async () => "Taglia M, mai messi");
    const r = await request(conVoce(trascrivi)).post("/api/valuta").send({ azione: "trascrivi", audio: AUDIO });
    expect(r.body).toEqual({ testo: "Taglia M, mai messi" });
    expect(trascrivi).toHaveBeenCalledWith(AUDIO);
  });

  it("rifiuta formati non audio e registrazioni troppo lunghe; avvisa se non sente nulla", async () => {
    const app = conVoce(async () => "");
    expect((await request(app).post("/api/valuta").send({ azione: "trascrivi", audio: "data:text/html;base64,AAAA" })).status).toBe(400);
    expect((await request(app).post("/api/valuta").send({ azione: "trascrivi", audio: "data:audio/webm;base64," + "A".repeat(1_500_000) })).status).toBe(400);
    expect((await request(app).post("/api/valuta").send({ azione: "trascrivi", audio: AUDIO })).status).toBe(422);
  });
});
