# Produk 2: Sisa Untung

**Status: versi SaaS tayang 8 Des 2026 (dibangun dengan bantuan AI), belum divalidasi ke penjual. Perbaikan 11 Des 2026 sudah ada di kode, tetapi situs tayang belum diperbarui.** Masalah nomor 28 (biaya marketplace berlapis membuat margin tipis). Nama belum dipakai di PDKI menurut pencarian kata kunci 7 Des 2026, lihat [cek-pdki.md](../03-pemasaran/cek-pdki.md).

Fungsi inti (satu kalimat): menghitung untung bersih per produk setelah potongan marketplace, lalu menyimpan daftar produk di akun supaya produk yang rugi dan harga jual minimumnya langsung terlihat.
Penanggung jawab: Doni Sulistiyawan (disetujui kelompok, disampaikan Doni 8 Des 2026)
Bentuk: aplikasi web SaaS dengan akun pengguna (HP dan laptop)

Coba sekarang: https://sisa-untung.pages.dev (ada tombol **Coba akun demo** berisi 8 produk contoh, tanpa daftar)

## Isi folder

| Folder / berkas | Isi |
|---|---|
| [`aplikasi/`](aplikasi/) | Versi SaaS yang tayang: landing page, akun, dashboard, database. Kode lengkapnya ada di sini. |
| [`index.html`](index.html) | Versi pertama (7 Des 2026): kalkulator satu berkas, data hanya di peramban. Disimpan sebagai riwayat. |
| [`uji.mjs`](uji.mjs) | 5 uji rumus untuk versi pertama. |
| [`landing/`](landing/) | Landing page versi pertama; tombol coba mengarah ke situs tayang. Tombol pra-pesan masih nonaktif karena formnya belum ada. |

## Yang bisa dilakukan pengguna

1. **Daftar dan masuk.** Akun, produk, tarif, dan riwayat tersimpan di database server, jadi bisa dibuka dari HP atau laptop mana pun.
2. **Kalkulator keuntungan.** Isi harga jual, diskon, modal, kemasan, iklan, dan potongan marketplace (persen admin, persen program, biaya tetap). Hasilnya untung bersih, margin, rincian ke mana uang pergi, dan harga jual minimum untuk target untung.
3. **Daftar produk.** Simpan, ubah, duplikat, dan hapus produk (bisa dibatalkan). Ada pencarian, filter marketplace, urutan, serta label Profitable, Low Margin, dan Loss.
4. **Overview.** Ringkasan total potensi untung, margin rata-rata, produk rugi, serta grafik pendapatan dan biaya.
5. **Analisis keuntungan.** Grafik margin per produk, perbandingan antar marketplace, titik impas, dan insight otomatis dari data.
6. **Tarif marketplace.** Saat tarif sebuah platform naik, aplikasi menghitung ulang semua produk di platform itu dan **menunjukkan dulu produk mana yang akan berubah jadi rugi** sebelum tarif diterapkan.
7. **Riwayat perhitungan.** Setiap simpan, ubah, duplikat, hapus, dan perubahan tarif tercatat.
8. **Laporan Excel.** Unduh laporan `.xlsx` berisi ringkasan, 5 grafik dengan penjelasan cara membaca, data per produk dengan rumus, dan keterangan kolom.
9. **Pengaturan akun.** Ubah profil, ganti kata sandi, keluar, dan hapus akun beserta datanya.
10. **Lupa kata sandi.** Tautan atur ulang dikirim lewat email (berlaku 30 menit, sekali pakai). Butuh kunci Resend, lihat bagian "Belum ada".

Preset tarif per platform sengaja tidak diisi karena tarif berbeda per kategori dan sering berubah; pengguna mengisi sesuai pusat penjual tokonya.

## Kenapa bukan kalkulator gratis biasa

Kalkulator margin sekali pakai sudah ada gratis di web (lihat [riset-pesaing.md](../02-penilaian/riset-pesaing.md)). Nilai yang diuji untuk berlangganan sekarang sudah dibangun dan bisa dicoba:

- **Daftar produk tersimpan per akun**, tidak hilang saat ganti perangkat.
- **Peringatan saat biaya platform berubah sehingga produk jadi rugi**, sebelum tarif baru diterapkan.
- Analisis lintas produk dan laporan Excel yang bisa dibawa ke rapat atau ke pemilik modal.

## Cara kerja teknis

- **Tampilan:** React 18 + TypeScript + Vite, Tailwind CSS, grafik Recharts, animasi Framer Motion, GSAP, dan Lenis.
- **Server:** Cloudflare Pages Functions di [`aplikasi/functions/api/[[path]].ts`](aplikasi/functions/api/%5B%5Bpath%5D%5D.ts).
- **Database:** Cloudflare D1 (SQLite) paket gratis. Skema di [`aplikasi/db/schema.sql`](aplikasi/db/schema.sql): tabel `users`, `sessions`, `user_data`, `password_resets`, `login_attempts`.
- **Keamanan:**
  - Kata sandi di-hash PBKDF2 di server, dan hash tidak pernah dikirim ke peramban.
  - Sesi memakai cookie HttpOnly.
  - Percobaan masuk dibatasi 8 kali per 15 menit.
  - Permintaan dari situs lain ditolak.
  - Mengganti kata sandi mengeluarkan perangkat lain.
- **Simpan otomatis:**
  - Perubahan dikirim ke server sekitar 0,7 detik setelah diedit.
  - Saat offline, perubahan disimpan dulu di perangkat lalu dikirim begitu koneksi kembali.
  - Ikon di header menunjukkan status: tersimpan, menyimpan, offline, atau gagal.
- **Akun demo** hanya hidup di peramban dan tidak masuk database.

## Menjalankan di laptop

Butuh Node.js 20 atau lebih baru.

```bash
cd produk-2/aplikasi
npm install
npm run dev          # tampilan saja, http://127.0.0.1:5173
npm test             # 10 uji rumus kalkulator
```

Untuk mencoba akun dan database secara lokal:

```bash
npm run build
npx wrangler d1 execute sisa-untung-db --local --file db/schema.sql
npm run api          # server API + database lokal di port 8788
npm run dev          # di terminal lain; /api diteruskan ke port 8788
```

Tayang ke Cloudflare (butuh akses akun Cloudflare pemilik):

```bash
npm run build
npx wrangler pages deploy dist --project-name sisa-untung
```

Kunci email disimpan sebagai rahasia Cloudflare, **bukan** di berkas: `npx wrangler pages secret put RESEND_API_KEY --project-name sisa-untung`.

## Hasil uji (8 Des 2026)

- 10 uji rumus kalkulator lolos (`npm test`).
- 21 uji API akun dan data lolos di lokal dan di situs tayang. Yang diuji: daftar, masuk, simpan dan muat data, ganti sandi, hapus akun, tolak data rusak, tolak permintaan dari situs lain, dan pembatasan percobaan masuk.
- 11 uji alur lupa kata sandi lolos di lokal. Di situs tayang belum aktif karena kunci Resend belum dipasang.
- Dicek di peramban pada lebar 375, 800, 1100, dan 1440 px.

**Pemeriksaan 11 Des 2026 (Dzaki, dengan bantuan AI):** `npm ci`, 10 uji rumus, build, dan 18 uji logika server (SQLite di Node) lolos. Uji lewat server lokal Cloudflare gagal di database lokal. Form hapus akun yang baru (wajib kata sandi) belum dicoba di peramban.

## Belum ada

- **Tayang ulang perbaikan 11 Des 2026** (hapus akun wajib kata sandi, pesan gagal masuk disamakan, `package-lock.json` disinkronkan). Butuh akses akun Cloudflare pemilik: `npm run build` lalu `npx wrangler pages deploy dist --project-name sisa-untung`.
- **Email lupa kata sandi di situs tayang.** Kunci Resend belum dipasang. Tanpa domain sendiri, Resend hanya bisa mengirim ke email pemilik akun Resend.
- **Pembayaran langganan dan form pra-pesan.**
- **Hubungan langsung ke akun marketplace (API Shopee, Tokopedia, dan lainnya).**
  - Ditunda karena butuh pendaftaran mitra resmi di tiap marketplace.
  - Aplikasi tidak akan pernah meminta kata sandi marketplace pengguna.
- **Validasi ke penjual** (Form D, lihat [validasi-doni.md](../02-penilaian/validasi/validasi-doni.md)).

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain (sudah tayang di https://sisa-untung.pages.dev, belum dicoba di HP orang lain)
- [ ] Sudah dicoba satu orang di luar kelompok
- [x] Tidak ada kunci atau data pengguna sungguhan di folder (dipindai 8 Des 2026; akun uji dihapus dari database)
