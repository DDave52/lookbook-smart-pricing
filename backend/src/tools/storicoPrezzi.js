const normalizza = (s) => s.trim().toLowerCase();

export function mediana(numeri) {
  const n = [...numeri].sort((a, b) => a - b);
  const meta = Math.floor(n.length / 2);
  return n.length % 2 ? n[meta] : (n[meta - 1] + n[meta]) / 2;
}

// Stessa regola di suggest_price nel progetto Python LookBook: mediana, e nessun prezzo sotto il numero minimo di vendite.
export async function storicoPrezzi({ brand, categoria }, archivio, minimo = 3) {
  const prezzi = await archivio.prezziVenduti(normalizza(brand), normalizza(categoria));
  if (prezzi.length < minimo) return { prezzo_mediano: null, vendite: prezzi.length, nota: "pochi dati interni", dati: "simulati" };
  return { prezzo_mediano: Math.round(mediana(prezzi) * 100) / 100, vendite: prezzi.length, dati: "simulati" };
}
