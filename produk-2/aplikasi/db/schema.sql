-- Skema database Sisa Untung (Cloudflare D1 / SQLite).
-- Jalankan: npx wrangler d1 execute sisa-untung-db --remote --file db/schema.sql

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  shop        TEXT NOT NULL DEFAULT '',
  salt        TEXT NOT NULL,
  hash        TEXT NOT NULL,          -- PBKDF2-SHA256, 100.000 iterasi
  created_at  TEXT NOT NULL
);

-- Token sesi disimpan sebagai hash SHA-256; token aslinya hanya ada di cookie HttpOnly.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

-- Semua data kerja pengguna (produk, tarif, riwayat) sebagai satu dokumen JSON.
CREATE TABLE IF NOT EXISTS user_data (
  user_id     TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data        TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Token atur ulang kata sandi (dikirim lewat email, berlaku 30 menit, sekali pakai).
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash  TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS password_resets_user ON password_resets(user_id);

-- Pembatas percobaan masuk (anti tebak kata sandi).
CREATE TABLE IF NOT EXISTS login_attempts (
  key         TEXT PRIMARY KEY,
  count       INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
