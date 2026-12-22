// Crea le immagini sintetiche: vetrina.json per gli esempi dell'app, esempi.json per i capi di prova. Uso (da backend/): node ../valutazione/genera_esempi.js [nome ...]
import { access, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(new URL("../backend/package.json", import.meta.url));
require("dotenv").config({ path: new URL("../backend/.env", import.meta.url).pathname, quiet: true });
const { OpenAI } = require("openai");
const openai = new OpenAI();
const elenco = async (f) => JSON.parse(await readFile(new URL(f, import.meta.url), "utf8"));
const capi = [...(await elenco("./esempi.json")), ...(await elenco("./vetrina.json"))];
const scelti = process.argv.slice(2);

await Promise.all(capi.filter((x) => !scelti.length || scelti.includes(x.nome)).map(async (c) => {
  const file = new URL(c.valutazione ? `./foto/${c.nome}.jpg` : `../frontend/public/esempi/${c.nome}.jpg`, import.meta.url);
  if (await access(file).then(() => true, () => false)) { return console.log("già presente", c.nome); }
  try {
    const r = await openai.images.generate({
      model: "gpt-image-2.5-flare", size: "1024x1024", quality: c.valutazione ? "medium" : "high", output_format: "jpeg", output_compression: 80,
      prompt: `Foto realistica scattata in casa con il telefono, per un annuncio di abbigliamento usato: ${c.descrizione}. Luce naturale, sfondo semplice, nessuna persona, nessun logo, ${c.testo ? `unica scritta: "${c.testo}"` : "nessuna scritta"}.`,
    });
    await writeFile(file, Buffer.from(r.data[0].b64_json, "base64"));
    console.log("creata", c.nome, "· token", r.usage?.total_tokens);
  } catch (e) { console.log("errore", c.nome, e.status, e.code); process.exitCode = 1; }
}));
