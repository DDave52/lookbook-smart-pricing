// Archivio su Postgres (Neon). Solo query con parametri: nessun dato finisce dentro il testo SQL.
const CAMPI = "m.v->>'ruolo', m.v->>'testo', nullif(m.v->'stima', 'null'::jsonb), nullif(m.v->'annuncio', 'null'::jsonb), nullif(m.v->'meta', 'null'::jsonb)";
const righe = (n) => `jsonb_array_elements($${n}::jsonb) with ordinality as m(v, n)`;

export function creaArchivioPostgres(db) {
  return {
    tipo: "postgres",
    async prezziVenduti(brand, categoria) {
      const { rows } = await db.query("select prezzo::float8 as prezzo from vendite_simulate where brand = $1 and categoria = $2", [brand, categoria]);
      return rows.map((r) => r.prezzo);
    },
    // Una sola istruzione: o si salva tutto o niente.
    async creaConversazione({ proprietario, capo, messaggi }) {
      const { rows } = await db.query(
        `with c as (insert into conversazioni (proprietario, capo) values ($1, $2::jsonb) returning id),
              i as (insert into messaggi (conversazione_id, ruolo, testo, stima, annuncio, meta)
                    select c.id, ${CAMPI} from c, ${righe(3)} order by m.n)
         select id from c`,
        [proprietario, JSON.stringify(capo), JSON.stringify(messaggi)],
      );
      return rows[0].id;
    },
    async leggiConversazione(id, proprietario) {
      const c = await db.query("select id, capo, creata_il from conversazioni where id = $1 and proprietario = $2", [id, proprietario]);
      if (!c.rows.length) return null;
      const m = await db.query("select ruolo, testo, stima, annuncio, meta from messaggi where conversazione_id = $1 order by id", [id]);
      return { ...c.rows[0], messaggi: m.rows };
    },
    async aggiungiMessaggi(id, messaggi) {
      await db.query(
        `insert into messaggi (conversazione_id, ruolo, testo, stima, annuncio, meta)
         select $1::uuid, ${CAMPI} from ${righe(2)} order by m.n`,
        [id, JSON.stringify(messaggi)],
      );
    },
    async elenco(proprietario) {
      const { rows } = await db.query("select id, capo, creata_il from conversazioni where proprietario = $1 order by creata_il desc limit 20", [proprietario]);
      return rows;
    },
  };
}
