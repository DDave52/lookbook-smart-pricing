// Limiti e valori ammessi: un solo posto per back end, prompt e test.
export const CATEGORIE = ["maglieria", "t-shirt e top", "camicie", "pantaloni", "jeans", "gonne", "vestiti", "giacche e cappotti", "scarpe", "borse", "accessori"];
export const STATI = ["nuovo", "buono", "usato"];
export const LIMITI = {
  brand: 60,
  messaggio: 500,
  fotoBase64: 2_000_000, // circa 1,5 MB di immagine
  messaggiPerConversazione: 20, // domande dell'utente dopo la stima
  cronologia: 12, // messaggi recenti rimandati al modello
  giriTool: 2,
  timeoutMs: 45_000,
  descrizione: 80,
  ricerchePerStima: 1,
  timeoutRicercaMs: 20_000,
  richiesteOgni15Min: 30,
};
// Siti di annunci tra privati: esclusi dalla ricerca web. I loro termini vietano la lettura automatica e i prezzi sono di
// capi usati, non di listino.
export const MARKETPLACE = ["vinted.it", "vinted.com", "subito.it", "wallapop.com", "ebay.it", "ebay.com", "depop.com", "vestiairecollective.com", "vestiairecollective.it"];
