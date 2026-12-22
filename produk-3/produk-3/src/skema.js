// Skema Postgres. Dijalankan idempotent saat instance pertama menerima permintaan.
export const SKEMA = `
SELECT pg_advisory_xact_lock(730193);

CREATE TABLE IF NOT EXISTS pengguna (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  garam TEXT NOT NULL,
  sandi_hash TEXT NOT NULL,
  dibuat INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sesi (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  kedaluwarsa INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sesi_user ON sesi(user_id);
CREATE TABLE IF NOT EXISTS percobaan (
  kunci TEXT PRIMARY KEY,
  jumlah INTEGER NOT NULL,
  mulai INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS langganan (
  user_id INTEGER PRIMARY KEY REFERENCES pengguna(id) ON DELETE CASCADE,
  paket TEXT NOT NULL,
  sampai INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pembayaran (
  order_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  paket TEXT NOT NULL,
  jumlah INTEGER NOT NULL,
  status TEXT NOT NULL,
  payment_id TEXT,
  link TEXT,
  dibuat INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pembayaran_user ON pembayaran(user_id, dibuat);

CREATE TABLE IF NOT EXISTS kegiatan (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  organisasi TEXT NOT NULL DEFAULT '',
  tempat TEXT NOT NULL DEFAULT '',
  mulai TEXT NOT NULL DEFAULT '',
  selesai TEXT NOT NULL DEFAULT '',
  latar TEXT NOT NULL DEFAULT '',
  tujuan TEXT NOT NULL DEFAULT '',
  ketua TEXT NOT NULL DEFAULT '',
  bendahara TEXT NOT NULL DEFAULT '',
  dibuat INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS kegiatan_user ON kegiatan(user_id);
CREATE TABLE IF NOT EXISTS pos (
  id SERIAL PRIMARY KEY,
  kegiatan_id INTEGER NOT NULL REFERENCES kegiatan(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  nama TEXT NOT NULL,
  anggaran INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS pos_kegiatan ON pos(kegiatan_id);
CREATE TABLE IF NOT EXISTS transaksi (
  id SERIAL PRIMARY KEY,
  kegiatan_id INTEGER NOT NULL REFERENCES kegiatan(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  tanggal TEXT NOT NULL,
  jenis TEXT NOT NULL CHECK (jenis IN ('masuk', 'keluar')),
  pos_id INTEGER REFERENCES pos(id) ON DELETE SET NULL,
  uraian TEXT NOT NULL,
  jumlah INTEGER NOT NULL CHECK (jumlah > 0),
  no_bukti TEXT NOT NULL DEFAULT '',
  tautan_bukti TEXT NOT NULL DEFAULT '',
  ada_bukti BOOLEAN NOT NULL DEFAULT FALSE,
  dibuat INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS transaksi_kegiatan ON transaksi(kegiatan_id, tanggal);
`;
