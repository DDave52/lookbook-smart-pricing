const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];

// Regola pratica scritta a mano, non un dato misurato: si pubblica quando inizia la stagione del capo.
const MESI_BUONI = {
  maglieria: [9, 10, 11, 12, 1],
  "giacche e cappotti": [9, 10, 11, 12, 1],
  "t-shirt e top": [3, 4, 5, 6, 7],
  gonne: [3, 4, 5, 6, 9],
  vestiti: [3, 4, 5, 6, 11, 12],
};

export function stagionalita({ categoria }, oggi = new Date()) {
  const mesi = MESI_BUONI[categoria];
  if (!mesi) return { in_stagione: true, mesi_consigliati: "tutto l'anno", fonte: "regola pratica" };
  return {
    in_stagione: mesi.includes(oggi.getMonth() + 1),
    mesi_consigliati: mesi.map((m) => MESI[m - 1]).join(", "),
    fonte: "regola pratica",
  };
}
