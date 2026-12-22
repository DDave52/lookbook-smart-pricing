import { createHash, randomUUID } from "node:crypto";
import { Router } from "express";
import { IdConversazione, Richiesta } from "../ai/schema.js";
import { ErroreApp } from "../errori.js";

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const impronta = (id) => createHash("sha256").update(id).digest("hex");

function valida(schema, dati) {
  const r = schema.safeParse(dati);
  if (!r.success) throw new ErroreApp(400, "dati_non_validi", r.error.issues[0].message);
  return r.data;
}

// Un solo indirizzo. POST esegue un'azione (stima, domanda, domande, annuncio, trascrivi), GET rilegge.
export function rottaValuta(servizio, { scrittura, lettura }) {
  const rotta = Router();

  rotta.post("/api/valuta", scrittura, async (req, res) => {
    const inviato = req.get("x-client-id");
    // L'id anonimo nasce nel server. Nell'archivio finisce solo la sua impronta.
    const clientId = UUID.test(inviato ?? "") ? inviato : randomUUID();
    const risposta = await servizio.esegui(valida(Richiesta, req.body ?? {}), impronta(clientId));
    res.set("x-client-id", clientId).json(risposta);
  });

  rotta.get("/api/valuta", lettura, async (req, res) => {
    const clientId = req.get("x-client-id") ?? "";
    const { conversationId } = req.query;
    if (conversationId === undefined) return res.json(UUID.test(clientId) ? await servizio.elenco(impronta(clientId)) : { conversazioni: [] });
    res.json(await servizio.rileggi(valida(IdConversazione, conversationId), impronta(clientId)));
  });

  return rotta;
}
