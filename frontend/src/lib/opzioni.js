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
export const ESEMPI = [
  { nome: "jeans", categoria: "jeans", brand: "Levi's", stato: "buone condizioni" },
  { nome: "cappotto", categoria: "giacche e cappotti", brand: "Zara", stato: "ottime condizioni" },
  { nome: "sneakers", categoria: "scarpe", brand: "Nike", stato: "discrete condizioni" },
  { nome: "vestito", categoria: "vestiti", brand: "Zara", stato: "nuovo con cartellino" },
  { nome: "maglione", categoria: "maglieria", brand: "Benetton", stato: "discrete condizioni" },
  { nome: "borsa", categoria: "borse", brand: "Furla", stato: "buone condizioni" },
  { nome: "tshirt", categoria: "t-shirt e top", brand: "H&M", stato: "buone condizioni" },
  { nome: "camicia", categoria: "camicie", brand: "Ralph Lauren", stato: "ottime condizioni" },
];
export const euro = (n) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
