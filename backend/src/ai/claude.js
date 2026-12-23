import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { LIMITI } from "../config.js";
import { DEFINIZIONI_TOOL } from "./prompt.js";

// Il servizio prepara i messaggi nel formato di OpenAI: qui si traducono in quello di Claude.
function parte(p) {
  if (p.type !== "input_image") return { type: "text", text: p.text };
  const [, media_type, data] = /^data:([^;]+);base64,(.+)$/s.exec(p.image_url);
  return { type: "image", source: { type: "base64", media_type, data } };
}
const messaggio = ({ role, content }) => ({ role, content: typeof content === "string" ? content : content.map(parte) });
const strumento = ({ name, description, parameters, strict }) => ({ name, description, input_schema: parameters, strict });

// Modello di riserva di un altro fornitore (lezione 4.14). Stessa forma di creaModello: chi lo usa non vede differenze.
export function creaModelloClaude({ apiKey, modello, anthropic = new Anthropic({ apiKey, timeout: LIMITI.timeoutRiservaMs, maxRetries: 0 }) }) {
  return {
    nome: modello,
    async genera({ istruzioni, input, schema, eseguiTool, tool = DEFINIZIONI_TOOL }) {
      const conversazione = input.map(messaggio);
      const token = { input: 0, output: 0 };
      const toolUsati = [];

      for (let giro = 0; giro <= LIMITI.giriTool; giro++) {
        let r;
        try {
          r = await anthropic.messages.parse({
            model: modello,
            max_tokens: 8000,
            system: istruzioni,
            messages: conversazione,
            output_config: { format: zodOutputFormat(schema), effort: "low" },
            ...(tool.length && { tools: tool.map(strumento), tool_choice: { type: giro === LIMITI.giriTool ? "none" : "auto" } }),
          });
        } catch (e) {
          if (e instanceof Anthropic.APIError) throw e;
          return { dati: null, token, toolUsati }; // JSON incompleto: il servizio ritenta una volta
        }
        token.input += r.usage?.input_tokens ?? 0;
        token.output += r.usage?.output_tokens ?? 0;
        if (r.stop_reason === "end_turn") return { dati: r.parsed_output ?? null, token, toolUsati };
        if (r.stop_reason !== "tool_use") return { dati: null, token, toolUsati }; // rifiuto, testo tagliato o schema non rispettato

        const chiamate = r.content.filter((b) => b.type === "tool_use");
        conversazione.push({ role: "assistant", content: r.content });
        const risultati = await Promise.all(chiamate.map((c) => eseguiTool(c.name, JSON.stringify(c.input))));
        conversazione.push({
          role: "user",
          content: chiamate.map((c, i) => {
            const { riservato, ...visibile } = risultati[i];
            toolUsati.push({ nome: c.name, risultato: visibile, ...(riservato && { riservato }) });
            return { type: "tool_result", tool_use_id: c.id, content: JSON.stringify(visibile) };
          }),
        });
      }
      return { dati: null, token, toolUsati };
    },
  };
}
