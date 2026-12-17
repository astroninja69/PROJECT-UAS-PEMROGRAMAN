-- Pembayaran manual lewat QRIS: batas waktu 10 menit dan kode unik untuk mencocokkan mutasi.
ALTER TABLE pembayaran ADD COLUMN kode_unik INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pembayaran ADD COLUMN kadaluarsa INTEGER;
