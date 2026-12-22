// Stessi valori di backend/src/config.js: il back end li ricontrolla sempre.
export const CATEGORIE = ["maglieria", "t-shirt e top", "camicie", "pantaloni", "jeans", "gonne", "vestiti", "giacche e cappotti", "scarpe", "borse", "accessori"];
// In ordine dal più usato al nuovo: "breve" è l'etichetta sul cursore.
export const STATI = [
  { valore: "discrete condizioni", breve: "Discrete", aiuto: "Segni evidenti o piccoli difetti" },
  { valore: "buone condizioni", breve: "Buone", aiuto: "Indossato, piccoli segni d’uso" },
  { valore: "ottime condizioni", breve: "Ottime", aiuto: "Indossato poche volte, nessun segno" },
  { valore: "nuovo senza cartellino", breve: "Nuovo", aiuto: "Mai indossato, senza cartellino" },
  { valore: "nuovo con cartellino", breve: "Cartellino", aiuto: "Mai indossato, cartellino ancora attaccato" },
];
export const MAX_FOTO = 10;
// Immagini create con l'AI: capi verosimili, senza loghi. Non sono foto né prodotti dei brand.
export const ESEMPI = [
  { nome: "jeans-levis", categoria: "jeans", brand: "Levi's", stato: "buone condizioni" },
  { nome: "maglia-uniqlo-jw-anderson", categoria: "maglieria", brand: "Uniqlo", stato: "ottime condizioni" }, // il radar trova la collaborazione dall'etichetta
  { nome: "cardigan-loro-piana", categoria: "maglieria", brand: "Loro Piana", stato: "ottime condizioni" },
  { nome: "blazer-massimo-dutti", categoria: "giacche e cappotti", brand: "Massimo Dutti", stato: "ottime condizioni" },
  { nome: "stivaletti-saint-laurent", categoria: "scarpe", brand: "Saint Laurent", stato: "buone condizioni" },
  { nome: "giacca-emporio-armani", categoria: "giacche e cappotti", brand: "Emporio Armani", stato: "ottime condizioni" },
  { nome: "borsa-bottega-veneta", categoria: "borse", brand: "Bottega Veneta", stato: "ottime condizioni" },
  { nome: "mocassini-loro-piana", categoria: "scarpe", brand: "Loro Piana", stato: "buone condizioni" },
  { nome: "abito-saint-laurent", categoria: "vestiti", brand: "Saint Laurent", stato: "ottime condizioni" },
];
export const euro = (n) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
