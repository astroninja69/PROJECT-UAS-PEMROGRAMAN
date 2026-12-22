# Produk 3: KasPanitia

**Status: versi pertama dibuat 22 Des 2026 (dengan bantuan AI), belum divalidasi ke bendahara panitia.** Masalah nomor 31 (bendahara panitia kewalahan mencatat kas, mencocokkan nota, dan merevisi LPJ), Top 5 nomor 5. Nama sementara, belum dicek di PDKI.

Fungsi inti (satu kalimat): bendahara panitia mencatat pemasukan dan pengeluaran kegiatan, menandai bukti nota, memantau realisasi tiap pos anggaran, lalu mencetak draf LPJ dari data itu.
Penanggung jawab: Dzaki Rizky Widiyarko (draf Top 5, belum disetujui kelompok)
Bentuk: aplikasi web SaaS (Vercel Functions + Postgres), pembayaran langganan lewat SumoPod (QRIS)

Coba sekarang: https://kaspanitia-roan.vercel.app (pendaftaran, kas, dan draf LPJ berjalan; **pembuatan tagihan SumoPod dari server Vercel sedang terblokir**, lihat "Masalah yang diketahui")

## Peringatan dari riset (baca sebelum melanjutkan)

[keputusan-top5.md](../02-penilaian/keputusan-top5.md) mencatat bahwa nomor 31 **belum divalidasi** dan pesaing langsung sudah ada (SMate Kas: catat kas, simpan nota, laporan; 4,3 dari 102 ulasan). Produk ini baru layak dipertahankan bila Form F menunjukkan celah yang nyata, misalnya format LPJ sesuai aturan kampus atau fakultas. Draf LPJ di sini bersifat umum dan **belum dicocokkan dengan format LPJ kampus mana pun**.

## Cara pakai

1. Daftar dengan email dan kata sandi, lalu buat kegiatan (otomatis berisi 5 pos anggaran bawaan yang bisa diubah).
2. Isi anggaran tiap pos, lalu catat setiap pemasukan dan pengeluaran. Centang "bukti sudah ada" atau isi tautan foto nota.
3. Di dasbor, pantau saldo, realisasi per pos, dan peringatan (pengeluaran tanpa bukti, pos melebihi anggaran).
4. Isi latar belakang, tujuan, serta nama ketua dan bendahara di **Pengaturan**, lalu buka **Draf LPJ** dan tekan Cetak / simpan PDF.

Gratis: 1 kegiatan dan 30 transaksi. Paket Dasar Rp25.000 per 30 hari: kegiatan dan transaksi tanpa batas plus ekspor CSV (harga uji, belum divalidasi).

## Menjalankan di laptop

```bash
cd produk-3
npm install
cp .env.example .env     # biarkan DATABASE_URL kosong: dev lokal memakai PGlite (Postgres di dalam Node) di .data/
npm run dev              # http://localhost:3000, MODE=simulasi: ada tombol "Simulasikan bayar"
npm run uji              # 106 pemeriksaan, tanpa jaringan
```

## Menayangkan di Vercel

1. Impor repo ini di Vercel dengan **Root Directory** `produk-3` (framework: Other, tanpa build command).
2. Pasang database: Vercel > Storage > Marketplace > **Neon** (Postgres). Pilih region **Singapore** agar dekat dengan fungsi (`sin1` di `vercel.json`). Ini mengisi `DATABASE_URL` / `POSTGRES_URL` otomatis. Tabel dibuat otomatis saat permintaan pertama.
3. Isi variabel lingkungan (Settings > Environment Variables, jenis **Sensitive**, jangan commit):
   - `MODE` = `sandbox` (uji) atau `live`
   - `SUMOPOD_API_KEY` = kunci dari dasbor SumoPod
   - `SUMOPOD_BASE` = alamat API SumoPod (kosong = sandbox `https://api-pay-sandbox.sumopod.com`; wajib diisi untuk `live`)
   - `WEBHOOK_TOKEN` = Webhook Token (berawalan `whtok_`) yang dibuat SumoPod di Managed Payment > Settings > Webhook setelah URL webhook disimpan. Bukan teks buatan sendiri, dan bukan Signing Secret (`whsec_`)
4. Di dasbor SumoPod (Managed Payment > Settings > Webhook), isi Webhook URL `https://<domain-anda>/webhook/sumopod` lalu Save & Test. SumoPod lalu menampilkan Webhook Token (`whtok_...`): salin ke `WEBHOOK_TOKEN` di Vercel. Tes pertama akan 401 karena token belum dipasang; kirim ulang setelah deploy ulang.
5. Deploy ulang setelah variabel diisi. Tanpa `DATABASE_URL`, aplikasi sengaja menampilkan "Server belum siap" (bukan memakai database sementara).

## Cara kerja pembayaran

Tombol berlangganan memanggil `POST {SUMOPOD_BASE}/api/v1/payments` (header `X-Api-Key`, metode QRIS), lalu mengarahkan pengguna ke `payment_link_url`. Paket aktif **hanya** saat SumoPod memanggil webhook `payment.completed` dengan token yang benar dan nominal yang cocok dengan tagihan; tidak ada tombol "saya sudah bayar" yang mengaktifkan paket. Webhook diproses sekali saja (idempoten) dan perpanjangan menambah 30 hari dari akhir masa aktif.

## Masalah yang diketahui

**Permintaan yang sama berhasil dari komputer pribadi saya, tetapi ditolak Cloudflare saat dipanggil dari server Vercel.**

- Tanggal dan waktu: 22 Des 2026, sekitar 11:54 WIB.
- Gejala: tombol Berlangganan menampilkan "Pembayaran gagal dibuat". Log fungsi Vercel (region sin1) mencatat `sumopod menolak 403`, dengan halaman HTML berjudul "Attention Required! | Cloudflare" dan server `cloudflare`, bukan balasan JSON dari API.
- Dari komputer pribadi (PowerShell, `POST /api/v1/payments` ke alamat sandbox yang sama, API Key sandbox yang sama) tagihan QRIS Rp25.000 berhasil dibuat: SumoPod membalas `payment_link_url` dan `status: pending`. Jadi API Key dan bentuk permintaan benar.
- Webhook dari SumoPod ke server (`/webhook/sumopod`) sudah sampai ke Vercel (tercatat di log), sehingga jalur masuk berfungsi. Yang terhalang hanya panggilan keluar dari server Vercel ke SumoPod.
- Dugaan (belum terbukti): aturan firewall Cloudflare di sisi SumoPod menolak permintaan dari alamat server cloud. Kode blokir (Ray ID) belum tercatat.
- Penyelesaian: perlu tindakan SumoPod (mengizinkan permintaan dari Vercel atau memberi cara lain). Tidak dicoba mengakali pelindung mereka lewat server perantara atau penyamaran.
- Status: belum ada jawaban dari SumoPod. Setelah ada solusi, uji ulang: klik Berlangganan, bayar di sandbox, pastikan webhook `payment.completed` mengaktifkan paket, lalu perbarui bagian ini.

## Belum ada

- **Pembayaran SumoPod belum teruji dari server Vercel** (lihat "Masalah yang diketahui"). Bentuk permintaan, nama peristiwa, dan header sudah dicocokkan dengan dokumentasi resmi (docs.sumopod.com) pada 22 Des 2026, tetapi alur bayar sampai langganan aktif lewat webhook belum pernah dijalankan dengan pembayaran sandbox sungguhan.
- Unggah foto nota ke server (saat ini hanya tautan, misalnya Google Drive).
- Format LPJ per kampus atau fakultas; draf saat ini generik.
- Lupa kata sandi dan verifikasi email.
- Berbagi akses ke ketua panitia (satu akun = satu bendahara).
- Validasi ke bendahara panitia (Form F masih 0 responden) dan uji oleh orang di luar kelompok.

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain
- [ ] Sudah dicoba satu orang di luar kelompok
- [x] Tidak ada kunci atau data pengguna sungguhan di folder
