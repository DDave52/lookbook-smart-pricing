// Stesso capo entro un giorno: si riusa la ricerca già fatta, che è la parte che costa.
export function creaPrezzoDaNuovo(ricerca, { durataMs = 24 * 60 * 60 * 1000, massimo = 500, adesso = Date.now } = {}) {
  const memoria = new Map();
  return async (capo) => {
    const chiave = JSON.stringify(Object.values(capo).map((v) => v.toLowerCase()));
    const salvata = memoria.get(chiave);
    if (salvata && adesso() - salvata.quando < durataMs) return { ...salvata.esito, riservato: { ...salvata.esito.riservato, ricerche: 0, token: { input: 0, output: 0 } } };

    const { trovato, collaborazione = "nessuna", ricerche, token } = await ricerca.cerca(capo);
    // "riservato" resta al back end: il modello che fa la stima vede solo il numero, mai testi o link presi dal web.
    const uso = { ricerche, token, modello: ricerca.nome };
    const collab = collaborazione === "nessuna" ? {} : { collaborazione_esiste: collaborazione === "confermata" };
    const esito = trovato
      ? { ...collab, prezzo_da_nuovo: trovato.prezzo, nota: "prezzo di listino pieno trovato sul web", riservato: { ...uso, prezzo_nuovo: trovato } }
      : { ...collab, prezzo_da_nuovo: null, nota: "modello non identificato con certezza: stima senza prezzo da nuovo", riservato: uso };
    if (memoria.size >= massimo) memoria.delete(memoria.keys().next().value);
    memoria.set(chiave, { quando: adesso(), esito });
    return esito;
  };
}
