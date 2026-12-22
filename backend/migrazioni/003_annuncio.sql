-- Annuncio scritto per i marketplace (titolo, descrizione, risposte dell'utente). Le domande non si salvano: si rigenerano.
alter table messaggi add column if not exists annuncio jsonb;
