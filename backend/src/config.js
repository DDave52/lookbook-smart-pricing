// Limiti e valori ammessi: un solo posto per back end, prompt e test.
export const CATEGORIE = ["maglieria", "t-shirt e top", "camicie", "pantaloni", "jeans", "gonne", "vestiti", "giacche e cappotti", "scarpe", "borse", "accessori"];

// Le condizioni usate dai marketplace dell'usato. La traccia chiede nuovo, buono e usato: ognuna appartiene a uno di questi gruppi.
export const CONDIZIONI = {
  "nuovo con cartellino": { gruppo: "nuovo", significato: "mai indossato, con il cartellino ancora attaccato" },
  "nuovo senza cartellino": { gruppo: "nuovo", significato: "mai indossato, senza cartellino" },
  "ottime condizioni": { gruppo: "buono", significato: "indossato poche volte, nessun segno visibile" },
  "buone condizioni": { gruppo: "buono", significato: "indossato, piccoli segni d'uso" },
  "discrete condizioni": { gruppo: "usato", significato: "segni d'uso evidenti o piccoli difetti, descritti nell'annuncio" },
};
export const STATI = Object.keys(CONDIZIONI);

export const AZIONI = ["stima", "domanda", "domande", "annuncio", "trascrivi"];

export const LIMITI = {
  brand: 80, // con il nome della collaborazione
  messaggio: 500,
  foto: 10,
  fotoBase64: 1_000_000, // circa 0,7 MB per foto, già rimpicciolita nel browser
  corpoRichiesta: "10mb",
  audioBase64: 1_400_000, // circa 1 MB: un minuto di voce compressa
  risposta: 500,
  domandeAnnuncio: 6,
  stile: 200,
  messaggiPerConversazione: 20, // domande dell'utente dopo la stima
  annunciPerConversazione: 10,
  cronologia: 12, // messaggi recenti rimandati al modello
  giriTool: 2,
  timeoutMs: 45_000,
  timeoutConRiservaMs: 20_000, // se c'è una riserva si aspetta meno: una stima di solito arriva in 5 secondi
  timeoutRiservaMs: 40_000,
  pausaPrincipaleMs: 60_000,
  richiesteOgni15Min: 40,
  richiesteAlGiorno: 500, // di tutti gli utenti insieme: protegge la spesa se qualcuno cambia indirizzo IP
  lettureOgni15Min: 300,
  descrizione: 120,
  ricerchePerStima: 1,
  timeoutRicercaMs: 20_000,
};

// Siti di annunci tra privati: esclusi dalla ricerca web. I loro termini vietano la lettura automatica e i prezzi sono di
// capi usati, non di listino.
export const MARKETPLACE = ["vinted.it", "vinted.com", "subito.it", "wallapop.com", "ebay.it", "ebay.com", "depop.com", "vestiairecollective.com", "vestiairecollective.it"];
