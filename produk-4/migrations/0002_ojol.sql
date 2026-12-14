-- Satu baris catatan = satu sesi narik di satu aplikasi pada satu hari. Semua uang dalam rupiah bulat.
CREATE TABLE catatan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  tanggal TEXT NOT NULL,
  aplikasi TEXT NOT NULL,
  jumlah_order INTEGER NOT NULL DEFAULT 0,
  jam REAL NOT NULL DEFAULT 0,
  km REAL NOT NULL DEFAULT 0,
  kotor INTEGER NOT NULL DEFAULT 0,
  potongan INTEGER NOT NULL DEFAULT 0,
  bensin INTEGER NOT NULL DEFAULT 0,
  makan INTEGER NOT NULL DEFAULT 0,
  lain INTEGER NOT NULL DEFAULT 0,
  dibuat INTEGER NOT NULL
);
CREATE INDEX catatan_user ON catatan(user_id, tanggal);

-- Target bulanan dan cadangan servis per hari kerja, diisi pengemudi sendiri.
CREATE TABLE pengaturan (
  user_id INTEGER PRIMARY KEY REFERENCES pengguna(id) ON DELETE CASCADE,
  target INTEGER NOT NULL DEFAULT 0,
  cadangan INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE percobaan (
  kunci TEXT PRIMARY KEY,
  jumlah INTEGER NOT NULL,
  mulai INTEGER NOT NULL
);
