# Produk 4: OjolBersih

**Status: versi pertama dibuat 13 Des 2026 oleh Dzaki dengan bantuan AI sebagai bahan awal, belum tayang. Muhammad Ramadhan Ardian Jamaludin belum memeriksa atau menyetujuinya.** Masalah nomor 41 (pendapatan bersih ojol; nomor 41–50 adalah bagian riset Rama). **Belum divalidasi:** Form E belum punya responden. Nama sementara, belum dicek di PDKI.

Fungsi inti (satu kalimat): pengemudi ojek online mencatat pendapatan, potongan aplikasi, bensin, dan makan tiap hari, lalu melihat pendapatan bersih per hari, per jam, dan per aplikasi.
Penanggung jawab: Muhammad Ramadhan Ardian Jamaludin (usulan dari draf Top 5; belum disetujui yang bersangkutan)
Bentuk: aplikasi web SaaS (Cloudflare Workers dan D1)

Coba sekarang: belum ada tautan tayang

## Cara pakai

1. Daftar dengan email dan kata sandi.
2. Di menu **Catat**, isi tanggal, aplikasi, order, jam, pendapatan kotor, potongan aplikasi, bensin, makan, dan lain-lain. Yang kosong dianggap nol.
3. Di menu **Akun**, isi target bulanan dan cadangan servis per hari narik (angka dari pengemudi sendiri, bukan angka bawaan).
4. Lihat **Ringkasan**: bersih bulan ini, per jam, ke mana uang kotor pergi, dan perbandingan antar aplikasi.

Mencatat dan ringkasan bulanan gratis. Paket Pro Rp15.000 per 30 hari membuka grafik 6 bulan dan ekspor CSV (harga uji, belum divalidasi).

Hasil adalah perkiraan dari angka yang diisi pengguna, bukan angka resmi aplikasi mana pun.

## Menjalankan di laptop

```powershell
cd produk-4
npm install
Copy-Item .dev.vars.example .dev.vars   # isi WEBHOOK_TOKEN dengan teks acak panjang
npm run migrasi:lokal
npm run dev
```

Di terminal lain: `npm run uji` (mode simulasi, tidak memanggil SumoPod). 40 pemeriksaan lolos pada 13 Des 2026.

## Sebelum tayang

1. `npx wrangler d1 create ojolbersih`, ganti `database_id` di `wrangler.jsonc`.
2. `npx wrangler d1 migrations apply ojolbersih --remote`.
3. `npx wrangler secret put SUMOPOD_API_KEY` dan `npx wrangler secret put WEBHOOK_TOKEN`.
4. `npx wrangler deploy`, lalu atur Webhook URL SumoPod ke `<alamat>/webhook/sumopod`.

## Belum ada

- Validasi ke pengemudi (Form E) dan harga yang mau dibayar.
- Uji ke SumoPod Sandbox sungguhan.
- Lupa kata sandi dan verifikasi email.
- Impor otomatis dari aplikasi ojol (tidak ada dan tidak direncanakan; aplikasi tidak pernah meminta kata sandi aplikasi ojol).
- Pemeriksaan kode oleh penanggung jawab.

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain
- [ ] Sudah dicoba satu orang di luar kelompok
- [x] Tidak ada kunci atau data pengguna sungguhan di folder
