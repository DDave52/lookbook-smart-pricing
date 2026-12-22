import OpenAI, { toFile } from "openai";
import { LIMITI } from "../config.js";

// Voce → testo (lezione 6.4). L'audio resta in memoria per la sola durata della richiesta: non si salva e non finisce nei log.
export function creaTrascrittore({ apiKey, modello = "gpt-transcribe", openai = new OpenAI({ apiKey, timeout: LIMITI.timeoutMs, maxRetries: 1 }) }) {
  return {
    nome: modello,
    async trascrivi(dataUrl) {
      const [, tipo, base64] = dataUrl.match(/^data:(audio\/[\w-]+)[^,]*;base64,(.+)$/);
      const estensione = { "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/mpeg": "mp3" }[tipo] ?? tipo.split("/")[1];
      const file = await toFile(Buffer.from(base64, "base64"), `voce.${estensione}`, { type: tipo });
      const r = await openai.audio.transcriptions.create({
        file,
        model: modello,
        languages: ["it"],
        prompt: "Una persona descrive un capo di abbigliamento usato che vuole vendere: taglia, misure, difetti, motivo della vendita.",
        response_format: "json",
      });
      return r.text.trim().slice(0, LIMITI.risposta);
    },
  };
}
