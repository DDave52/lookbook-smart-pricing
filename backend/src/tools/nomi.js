// Confronto tra il brand scritto da chi vende e i nomi letti sul capo.
export const semplice = (t) => t.normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();

// "Zara x Bad Bunny" → ["Zara", "Bad Bunny"]
export const parti = (brand) => brand.split(/\s+x\s+|\s*×\s*/i).filter(Boolean);

// "Zara x Bad Bunny" e "ZARA" vanno d'accordo, "H&M" e "Zara" no.
export function brandDiverso(dichiarato, letto) {
  const [a, b] = [semplice(dichiarato), semplice(letto)];
  return !!b && !a.includes(b) && !b.includes(a);
}

const GENERICHE = new Set("man men woman women uomo donna kids junior boy girl basic home jeans denim sport studio collection collezione edition the by for per di and with x srl spa inc ltd made in italy regular slim fit".split(" "));
// Quello che resta di un nome tolto il brand: "ZARA Benito Antonio" → "Benito Antonio", "Zara Man" → "".
export function nomeEstraneo(brand, nome) {
  if (brandDiverso(brand, nome)) return nome;
  const noti = parti(brand).map(semplice);
  if (semplice(brand).includes(semplice(nome))) return "";
  return nome
    .split(/\s+/)
    .filter((p) => {
      const resto = noti.reduce((r, n) => (n ? r.replace(n, "") : r), semplice(p));
      return resto.length > 1 && !GENERICHE.has(resto) && !noti.some((n) => n.includes(resto));
    })
    .join(" ");
}
