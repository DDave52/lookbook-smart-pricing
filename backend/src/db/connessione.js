import pg from "pg";

export function creaPool(connectionString) {
  const pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 15_000 });
  // Neon chiude le connessioni ferme: senza questo ascoltatore il server si spegnerebbe.
  pool.on("error", (e) => console.error(JSON.stringify({ codice: "db_connessione", tipo: e.code ?? e.name })));
  return pool;
}
