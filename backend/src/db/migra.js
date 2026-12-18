import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import { creaPool } from "./connessione.js";

if (!process.env.DATABASE_URL) {
  console.error("Manca DATABASE_URL nel file .env.");
  process.exit(1);
}
const cartella = new URL("../../migrazioni/", import.meta.url);
const pool = creaPool(process.env.DATABASE_URL);
try {
  for (const file of (await readdir(cartella)).sort()) {
    await pool.query(await readFile(new URL(file, cartella), "utf8"));
    console.log("ok", file);
  }
} finally {
  await pool.end();
}
