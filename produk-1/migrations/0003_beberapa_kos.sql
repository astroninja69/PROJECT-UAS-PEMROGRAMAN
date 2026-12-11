-- Satu pemilik bisa punya beberapa kos; kamar berada di dalam kos.
CREATE TABLE kos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  dibuat INTEGER NOT NULL
);
CREATE INDEX kos_user ON kos(user_id);
ALTER TABLE kamar ADD COLUMN kos_id INTEGER REFERENCES kos(id) ON DELETE CASCADE;

-- Kamar yang sudah ada dipindahkan ke "Kos utama" milik pemiliknya.
INSERT INTO kos (user_id, nama, dibuat) SELECT DISTINCT user_id, 'Kos utama', unixepoch() FROM kamar;
UPDATE kamar SET kos_id = (SELECT id FROM kos WHERE kos.user_id = kamar.user_id);
