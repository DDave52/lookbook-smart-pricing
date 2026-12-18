import pg from "pg";

export function creaPool(connectionString) {
  // Neon consegna sslmode=require: qui chiediamo in modo esplicito di verificare anche il certificato.
  const url = connectionString.replace("sslmode=require", "sslmode=verify-full");
  const pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 15_000 });
  // Neon chiude le connessioni ferme: senza questo ascoltatore il server si spegnerebbe.
  pool.on("error", (e) => console.error(JSON.stringify({ codice: "db_connessione", tipo: e.code ?? e.name })));
  return pool;
}
