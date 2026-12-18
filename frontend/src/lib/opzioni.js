// Stessi valori di backend/src/config.js: il back end li ricontrolla sempre.
export const CATEGORIE = ["maglieria", "t-shirt e top", "camicie", "pantaloni", "jeans", "gonne", "vestiti", "giacche e cappotti", "scarpe", "borse", "accessori"];
export const STATI = [
  { valore: "nuovo", aiuto: "mai usato" },
  { valore: "buono", aiuto: "pochi segni" },
  { valore: "usato", aiuto: "segni visibili" },
];
export const ESEMPI = [
  { nome: "jeans", categoria: "jeans", brand: "Levi's", stato: "buono" },
  { nome: "cappotto", categoria: "giacche e cappotti", brand: "Zara", stato: "buono" },
  { nome: "sneakers", categoria: "scarpe", brand: "Nike", stato: "usato" },
  { nome: "vestito", categoria: "vestiti", brand: "Zara", stato: "nuovo" },
  { nome: "maglione", categoria: "maglieria", brand: "Benetton", stato: "usato" },
  { nome: "borsa", categoria: "borse", brand: "Furla", stato: "buono" },
  { nome: "tshirt", categoria: "t-shirt e top", brand: "H&M", stato: "buono" },
  { nome: "camicia", categoria: "camicie", brand: "Ralph Lauren", stato: "buono" },
];
export const euro = (n) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
