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
  richiesteOgni15Min: 30,
};
