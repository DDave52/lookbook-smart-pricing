import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { describe, expect, it, vi } from "vitest";
import { creaModelloClaude } from "../src/ai/claude.js";
import { conRiserva } from "../src/ai/riserva.js";
import { OutputStima } from "../src/ai/schema.js";

const esito = (x) => ({ dati: { x }, token: { input: 1, output: 1 }, toolUsati: [] });
const errore = (status) => Object.assign(new Error("chiave-segreta"), { status });

describe("modello di riserva", () => {
  const prova = (primo, secondo = async () => esito("riserva"), opzioni = {}) => {
    const p = { nome: "principale", genera: vi.fn(primo) }, r = { nome: "riserva", genera: vi.fn(secondo) }, log = vi.fn();
    return { p, r, log, m: conRiserva(p, r, { log, ...opzioni }) };
  };

  it("se il principale risponde, la riserva non viene chiamata", async () => {
    const { m, r } = prova(async () => esito("principale"));
    expect((await m.genera({})).dati.x).toBe("principale");
    expect(r.genera).not.toHaveBeenCalled();
  });

  it.each([401, 429, 500, 503])("con errore %i risponde la riserva, che riceve la stessa richiesta", async (stato) => {
    const { m, r, log } = prova(async () => { throw errore(stato); });
    const richiesta = { input: ["x"] };
    expect(await m.genera(richiesta)).toMatchObject({ dati: { x: "riserva" }, modello: "riserva" });
    expect(r.genera).toHaveBeenCalledWith(richiesta);
    expect(log.mock.calls[0][0]).not.toContain("chiave-segreta");
  });

  it("interviene anche se OpenAI non risponde in tempo", async () => {
    const { m } = prova(async () => { throw new OpenAI.APIConnectionTimeoutError(); });
    expect((await m.genera({})).modello).toBe("riserva");
  });

  it("un errore nostro (400) non viene nascosto dalla riserva", async () => {
    const { m, r } = prova(async () => { throw errore(400); });
    await expect(m.genera({})).rejects.toMatchObject({ status: 400 });
    expect(r.genera).not.toHaveBeenCalled();
  });

  it("dopo un guasto usa subito la riserva per un minuto, poi riprova il principale", async () => {
    let ora = 0;
    const { m, p } = prova(async () => { throw errore(500); }, undefined, { adesso: () => ora });
    await m.genera({}); await m.genera({});
    expect(p.genera).toHaveBeenCalledTimes(1);
    ora = 60_001; await m.genera({});
    expect(p.genera).toHaveBeenCalledTimes(2);
  });

  it("se non risponde nessuno dei due torna l'errore del principale e poi si riparte da lui", async () => {
    const { m, p } = prova(async () => { throw errore(429); }, async () => { throw errore(529); });
    await expect(m.genera({})).rejects.toMatchObject({ status: 429 });
    await expect(m.genera({})).rejects.toMatchObject({ status: 429 });
    expect(p.genera).toHaveBeenCalledTimes(2);
  });
});

describe("Claude come riserva", () => {
  const input = [{ role: "user", content: [{ type: "input_text", text: "Dati" }, { type: "input_image", image_url: "data:image/png;base64,AAAA", detail: "auto" }] }];
  const crea = (parse) => creaModelloClaude({ modello: "claude", anthropic: { messages: { parse } } });
  const base = { istruzioni: "Regole", input, schema: OutputStima, nomeSchema: "stima" };

  it("traduce foto, testo e tool, e tiene i dati riservati fuori dalla conversazione", async () => {
    const pensiero = { type: "thinking", thinking: "", signature: "s" };
    const parse = vi.fn()
      .mockResolvedValueOnce({ stop_reason: "tool_use", content: [pensiero, { type: "tool_use", id: "t1", name: "stagionalita", input: { categoria: "jeans" } }], usage: { input_tokens: 10, output_tokens: 2 } })
      .mockResolvedValueOnce({ stop_reason: "end_turn", content: [], parsed_output: { ok: 1 }, usage: { input_tokens: 5, output_tokens: 3 } });
    const eseguiTool = vi.fn(async () => ({ mesi: "tutti", riservato: { url: "segreto" } }));
    const r = await crea(parse).genera({ ...base, eseguiTool });
    expect(r).toMatchObject({ dati: { ok: 1 }, token: { input: 15, output: 5 }, toolUsati: [{ nome: "stagionalita", riservato: { url: "segreto" } }] });
    expect(eseguiTool).toHaveBeenCalledWith("stagionalita", '{"categoria":"jeans"}');
    const { system, messages, tools } = parse.mock.calls[1][0];
    expect(system).toBe("Regole");
    expect(messages[0].content[1]).toEqual({ type: "image", source: { type: "base64", media_type: "image/png", data: "AAAA" } });
    expect(messages[1].content[0]).toEqual(pensiero);
    expect(messages[2].content[0]).toEqual({ type: "tool_result", tool_use_id: "t1", content: '{"mesi":"tutti"}' });
    expect(tools[0]).toHaveProperty("input_schema");
  });

  it("si ferma dopo il numero massimo di giri", async () => {
    const parse = vi.fn(async (p) => (p.tool_choice.type === "none" ? { stop_reason: "end_turn", content: [], parsed_output: { ok: 1 } } : { stop_reason: "tool_use", content: [{ type: "tool_use", id: "t", name: "stagionalita", input: {} }] }));
    expect((await crea(parse).genera({ ...base, eseguiTool: async () => ({}) })).dati).toEqual({ ok: 1 });
    expect(parse).toHaveBeenCalledTimes(3);
  });

  it.each(["refusal", "max_tokens", "schema_enforcement_failed"])("scarta una risposta non completa: %s", async (stop_reason) => {
    const parse = async () => ({ stop_reason, content: [], parsed_output: { ok: 1 } });
    expect((await crea(parse).genera(base)).dati).toBeNull();
  });

  it("un errore dell'API passa a chi chiama, un JSON tagliato no", async () => {
    await expect(crea(async () => { throw new Anthropic.APIConnectionError({}); }).genera(base)).rejects.toThrow();
    expect((await crea(async () => { throw new SyntaxError("JSON"); }).genera(base)).dati).toBeNull();
  });
});
