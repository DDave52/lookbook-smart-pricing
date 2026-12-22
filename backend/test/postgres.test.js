import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { creaArchivioPostgres } from "../src/db/archivioPostgres.js";
import { storicoPrezzi } from "../src/tools/storicoPrezzi.js";

// Postgres vero, in locale: stesse migrazioni usate su Neon.
let db, archivio;
beforeAll(async () => {
  db = new PGlite();
  const cartella = new URL("../migrazioni/", import.meta.url);
  const file = (await readdir(cartella)).sort();
  for (const f of [...file, ...file]) await db.exec(await readFile(new URL(f, cartella), "utf8")); // due volte: devono essere ripetibili
  archivio = creaArchivioPostgres(db);
}, 30_000);

const capo = { categoria: "jeans", brand: "Levi's'; drop table messaggi;--", stato: "buono" };
const stima = { suggested_price: 22, range: { min: 18, max: 27 }, motivation: "ok", selling_tips: ["a", "b"] };

describe("archivio Postgres", () => {
  it("salva, continua e rilegge nell'ordine giusto", async () => {
    const id = await archivio.creaConversazione({ proprietario: "p1", capo, messaggi: [{ ruolo: "assistente", testo: null, stima, meta: { modello: "m" } }] });
    await archivio.aggiungiMessaggi(id, [
      { ruolo: "utente", testo: "E a 25 €?", stima: null, meta: null },
      { ruolo: "assistente", testo: "Sì", stima, meta: null },
      { ruolo: "assistente", testo: null, stima: null, annuncio: { titolo: "T", descrizione: "D" }, meta: null },
    ]);
    const c = await archivio.leggiConversazione(id, "p1");
    expect(c.capo).toEqual(capo);
    expect(c.messaggi.map((m) => m.testo)).toEqual([null, "E a 25 €?", "Sì", null]);
    expect(c.messaggi[3].annuncio).toEqual({ titolo: "T", descrizione: "D" });
    expect(c.messaggi[0].annuncio).toBeNull();
    expect(c.messaggi[0].stima).toEqual(stima);
    expect(c.messaggi[1].stima).toBeNull();
    expect(await archivio.leggiConversazione(id, "p2")).toBeNull();
    expect(await archivio.elenco("p1")).toHaveLength(1);
    expect(await archivio.elenco("p2")).toHaveLength(0);
  });

  it("calcola la mediana dalle vendite simulate", async () => {
    expect((await storicoPrezzi({ brand: "Levi's", categoria: "jeans" }, archivio)).prezzo_mediano).toBe(26.5);
    expect((await storicoPrezzi({ brand: "Adidas", categoria: "maglieria" }, archivio)).prezzo_mediano).toBeNull();
  });
});
