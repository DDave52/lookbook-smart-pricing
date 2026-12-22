// Prova la ricerca delle collaborazioni con nomi dati come testo (a pagamento). Uso (da backend/): node ../valutazione/collaborazioni.js
import { createRequire } from "node:module";
import { creaRadar } from "../backend/src/ai/radar.js";

createRequire(new URL("../backend/package.json", import.meta.url))("dotenv").config({ path: new URL("../backend/.env", import.meta.url).pathname, quiet: true });
const VERE = [["Uniqlo", "JW ANDERSON"], ["H&M", "KARL LAGERFELD"], ["Adidas", "WALES BONNER"], ["Nike", "JACQUEMUS"], ["H&M", "MUGLER"], ["Uniqlo", "MARIMEKKO"], ["Gucci", "THE NORTH FACE"], ["Zara", "NARCISO RODRIGUEZ"]];
const FALSE = [["Levi's", "GIANNI BERTOLOTTI"], ["Uniqlo", "MARTA VENEZIANI"], ["H&M", "PIETRO SALVANESCHI"], ["Zara", "LAVARE A MANO"]];

const radar = creaRadar({ apiKey: process.env.OPENAI_API_KEY, modello: "gpt-6-luna" });
const prova = (attesa) => async ([brand, nome]) => {
  const esito = await radar.cerca({ brand, nomi_sul_capo: [nome] }).catch((e) => ({ errore: e.message }));
  const giusto = !esito?.errore && !!esito === attesa;
  console.log(giusto ? "ok" : "NO", brand, "+", nome, "→", esito?.partner ?? esito?.errore ?? "nessuna", esito?.url ?? "");
  return giusto;
};
const conta = async (elenco, attesa) => `${(await Promise.all(elenco.map(prova(attesa)))).filter(Boolean).length}/${elenco.length}`;
const [vere, false_] = await Promise.all([conta(VERE, true), conta(FALSE, false)]);
console.log(`Vere riconosciute: ${vere}. Nomi estranei scartati: ${false_}.`);
