CREATE TABLE pengguna (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  garam TEXT NOT NULL,
  sandi_hash TEXT NOT NULL,
  dibuat INTEGER NOT NULL
);

CREATE TABLE sesi (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  kedaluwarsa INTEGER NOT NULL
);
CREATE INDEX sesi_user ON sesi(user_id);

CREATE TABLE langganan (
  user_id INTEGER PRIMARY KEY REFERENCES pengguna(id) ON DELETE CASCADE,
  paket TEXT NOT NULL,
  sampai INTEGER NOT NULL
);

CREATE TABLE pembayaran (
  order_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES pengguna(id) ON DELETE CASCADE,
  paket TEXT NOT NULL,
  jumlah INTEGER NOT NULL,
  status TEXT NOT NULL,
  payment_id TEXT,
  link TEXT,
  dibuat INTEGER NOT NULL
);
CREATE INDEX pembayaran_user ON pembayaran(user_id, dibuat);
