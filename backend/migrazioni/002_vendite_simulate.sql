-- Si ricarica da capo a ogni migrazione: sono solo dati d'esempio.
truncate vendite_simulate;
insert into vendite_simulate (brand, categoria, prezzo) values
  ('levi''s', 'jeans', 22), ('levi''s', 'jeans', 25), ('levi''s', 'jeans', 28), ('levi''s', 'jeans', 35),
  ('zara', 'vestiti', 10), ('zara', 'vestiti', 12), ('zara', 'vestiti', 15),
  ('zara', 'giacche e cappotti', 20), ('zara', 'giacche e cappotti', 25), ('zara', 'giacche e cappotti', 32),
  ('nike', 'scarpe', 30), ('nike', 'scarpe', 38), ('nike', 'scarpe', 45), ('nike', 'scarpe', 55),
  ('h&m', 't-shirt e top', 4), ('h&m', 't-shirt e top', 5), ('h&m', 't-shirt e top', 6),
  ('adidas', 'maglieria', 15), ('adidas', 'maglieria', 20);
