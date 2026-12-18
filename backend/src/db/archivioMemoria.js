import { randomUUID } from "node:crypto";

// Archivio in memoria: per i test e per lo sviluppo. Si svuota a ogni riavvio.
export function creaArchivioMemoria({ vendite = [] } = {}) {
  const conversazioni = new Map();
  return {
    tipo: "memoria",
    async prezziVenduti(brand, categoria) {
      return vendite.filter((v) => v.brand === brand && v.categoria === categoria).map((v) => v.prezzo);
    },
    async creaConversazione({ proprietario, capo, messaggi }) {
      const id = randomUUID();
      conversazioni.set(id, { id, proprietario, capo, creata_il: new Date().toISOString(), messaggi: [...messaggi] });
      return id;
    },
    async leggiConversazione(id, proprietario) {
      const c = conversazioni.get(id);
      return c && c.proprietario === proprietario ? structuredClone(c) : null;
    },
    async aggiungiMessaggi(id, messaggi) {
      conversazioni.get(id).messaggi.push(...messaggi);
    },
    async elenco(proprietario) {
      return [...conversazioni.values()]
        .filter((c) => c.proprietario === proprietario)
        .reverse()
        .slice(0, 20)
        .map(({ id, capo, creata_il }) => ({ id, capo, creata_il }));
    },
  };
}
