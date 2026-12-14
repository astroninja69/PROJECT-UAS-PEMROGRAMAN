CREATE TABLE kamar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  penyewa TEXT NOT NULL DEFAULT '',
  hp TEXT NOT NULL DEFAULT '',
  sewa INTEGER NOT NULL,
  tgl_tempo INTEGER NOT NULL,
  dibuat INTEGER NOT NULL
);
CREATE INDEX kamar_user ON kamar(user_id);

-- Tagihan menyimpan salinan nama kamar, penyewa, dan nominal saat dibuat,
-- supaya riwayat tidak berubah ketika data kamar diganti.
CREATE TABLE tagihan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  kamar_id INTEGER NOT NULL REFERENCES kamar(id) ON DELETE CASCADE,
  periode TEXT NOT NULL,
  jumlah INTEGER NOT NULL,
  jatuh_tempo TEXT NOT NULL,
  lunas_pada TEXT,
  UNIQUE (kamar_id, periode)
);
CREATE INDEX tagihan_user ON tagihan(user_id, periode);

CREATE TABLE percobaan (
  kunci TEXT PRIMARY KEY,
  jumlah INTEGER NOT NULL,
  mulai INTEGER NOT NULL
);
