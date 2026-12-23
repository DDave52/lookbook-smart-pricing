import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { LIMITI } from "../config.js";
import { DEFINIZIONI_TOOL } from "./prompt.js";

// L'SDK aggiunge alla risposta campi suoi (parsed, parsed_arguments) che l'API rifiuta se glieli rimandiamo.
function senzaCampiSdk({ parsed_arguments: _a, ...voce }) {
  if (Array.isArray(voce.content)) voce.content = voce.content.map(({ parsed: _p, ...parte }) => parte);
  return voce;
}

// I fornitori si conoscono solo in ai/: qui il modello, in claude.js la riserva, in ricercaNuovo.js la ricerca, in trascrizione.js la voce.
export function creaModello({ apiKey, modello, riserva = false, openai = new OpenAI({ apiKey, timeout: riserva ? LIMITI.timeoutConRiservaMs : LIMITI.timeoutMs, maxRetries: riserva ? 1 : 2 }) }) {
  return {
    nome: modello,
    async genera({ istruzioni, input, schema, nomeSchema, eseguiTool, tool = DEFINIZIONI_TOOL }) {
      const conversazione = [...input];
      const token = { input: 0, output: 0 };
      const toolUsati = [];

      for (let giro = 0; giro <= LIMITI.giriTool; giro++) {
        const r = await openai.responses.parse({
          model: modello,
          instructions: istruzioni,
          input: conversazione,
          text: { format: zodTextFormat(schema, nomeSchema) },
          ...(tool.length && { tools: tool, tool_choice: giro === LIMITI.giriTool ? "none" : "auto" }), // all'ultimo giro deve rispondere
          reasoning: { effort: "low" },
          max_output_tokens: 3000,
          store: false, // OpenAI non conserva la risposta per riusarla
          include: ["reasoning.encrypted_content"], // serve per continuare dopo un tool quando store è false
        });
        token.input += r.usage?.input_tokens ?? 0;
        token.output += r.usage?.output_tokens ?? 0;

        const chiamate = r.output.filter((o) => o.type === "function_call");
        if (!chiamate.length) return { dati: r.output_parsed ?? null, token, toolUsati };

        conversazione.push(...r.output.map(senzaCampiSdk));
        // I tool girano in parallelo. "riservato" resta al back end e non torna al modello.
        const risultati = await Promise.all(chiamate.map((c) => eseguiTool(c.name, c.arguments)));
        for (const [i, c] of chiamate.entries()) {
          const { riservato, ...visibile } = risultati[i];
          toolUsati.push({ nome: c.name, risultato: visibile, ...(riservato && { riservato }) });
          conversazione.push({ type: "function_call_output", call_id: c.call_id, output: JSON.stringify(visibile) });
        }
      }
      return { dati: null, token, toolUsati };
    },
  };
}
