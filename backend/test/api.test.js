import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { prezzoVerificato } from "../src/ai/ricercaNuovo.js";
import { creaModello } from "../src/ai/client.js";
import { OutputStima } from "../src/ai/schema.js";
import { creaApp } from "../src/app.js";
import { creaArchivioMemoria } from "../src/db/archivioMemoria.js";
import { creaServizio } from "../src/services/valutazione.js";
import { creaEsecutoreTool } from "../src/tools/index.js";
import { creaPrezzoDaNuovo } from "../src/tools/prezzoDaNuovo.js";
import { stagionalita } from "../src/tools/stagionalita.js";
import { storicoPrezzi } from "../src/tools/storicoPrezzi.js";

const FOTO = "data:image/jpeg;base64,AAAA";
const CAPO = { categoria: "jeans", brand: "Levi's", stato: "buono", foto: FOTO };
const STIMA = { suggested_price: 22, range: { min: 18, max: 27 }, motivation: "Motivo.", selling_tips: ["Uno", "Due"] };

function prepara(risposte, opzioni = {}) {
  const coda = [...risposte];
  const genera = vi.fn(async () => {
    const dati = coda.shift();
    if (dati instanceof Error) throw dati;
    return { dati, token: { input: 1, output: 1 }, toolUsati: [] };
  });
  const archivio = creaArchivioMemoria();
  const log = vi.fn();
  const app = creaApp({ servizio: creaServizio({ modello: { nome: "finto", genera }, archivio }), origine: "http://localhost:5173", log, ...opzioni });
  return { app, genera, log };
}
const ok = { capo_riconosciuto: true, ...STIMA };

describe("POST /api/valuta: nuova stima", () => {
  it("restituisce i 4 campi della traccia e manda la foto al modello", async () => {
    const { app, genera } = prepara([ok]);
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ conversationId: expect.any(String), ...STIMA });
    expect(genera.mock.calls[0][0].input[0].content[1].image_url).toBe(FOTO);
  });

  it.each([
    ["brand vuoto", { brand: "  " }],
    ["stato fuori elenco", { stato: "ottimo" }],
    ["categoria fuori elenco", { categoria: "barche" }],
    ["file non immagine", { foto: "data:application/pdf;base64,AAAA" }],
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
    expect(r.body.errore.codice).toBe("stima_non_valida");
    expect(genera).toHaveBeenCalledTimes(2);
  });

  it("avvisa se la foto non mostra un capo", async () => {
    const { app } = prepara([{ ...ok, capo_riconosciuto: false }]);
    expect((await request(app).post("/api/valuta").send(CAPO)).status).toBe(422);
  });

  it("foto troppo pesante: 413; errore interno: generico e senza dettagli nel log", async () => {
    const { app, log } = prepara([new Error("chiave segreta sk-123")]);
    expect((await request(app).post("/api/valuta").send({ ...CAPO, foto: "data:image/png;base64," + "A".repeat(2_300_000) })).status).toBe(413);
    const r = await request(app).post("/api/valuta").send(CAPO);
    expect(r.status).toBe(500);
    expect(JSON.stringify(r.body) + log.mock.calls.flat().join()).not.toContain("sk-123");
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
    const seconda = await request(app).post("/api/valuta").set("x-client-id", id).send({ conversationId, messaggio: "E a 25 €?" });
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
    expect((await request(app).post("/api/valuta").set("x-client-id", altro).send({ conversationId, messaggio: "ciao" })).status).toBe(404);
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
    const d = await request(app).post("/api/valuta").set("x-client-id", r.headers["x-client-id"]).send({ conversationId: r.body.conversationId, messaggio: "E a 25?" });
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
