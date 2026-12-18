create table if not exists conversazioni (
  id uuid primary key default gen_random_uuid(),
  proprietario text not null, -- impronta dell'id anonimo, mai l'id in chiaro
  capo jsonb not null,        -- categoria, brand, stato: la foto non viene salvata
  creata_il timestamptz not null default now()
);
create index if not exists conversazioni_proprietario on conversazioni (proprietario, creata_il desc);

create table if not exists messaggi (
  id bigint generated always as identity primary key,
  conversazione_id uuid not null references conversazioni (id) on delete cascade,
  ruolo text not null check (ruolo in ('utente', 'assistente')),
  testo text,
  stima jsonb,
  meta jsonb,                 -- modello, versione del prompt, token, strumenti usati
  creato_il timestamptz not null default now()
);
create index if not exists messaggi_conversazione on messaggi (conversazione_id, id);

-- Vendite inventate per la demo, non dati di mercato.
create table if not exists vendite_simulate (
  id bigint generated always as identity primary key,
  brand text not null,
  categoria text not null,
  prezzo numeric(8, 2) not null check (prezzo > 0)
);
create index if not exists vendite_brand_categoria on vendite_simulate (brand, categoria);
