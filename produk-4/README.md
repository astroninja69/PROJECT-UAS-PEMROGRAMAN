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
Copy-Item .dev.vars.example .dev.vars   # isi WEBHOOK_TOKEN dan ADMIN_TOKEN dengan teks acak panjang
npm run migrasi:lokal
npm run dev
```

Di terminal lain: `npm run uji`. Jalankan dua kali: sekali dengan `MODE=simulasi` di `.dev.vars` (54 pemeriksaan lolos) dan sekali dengan `MODE=manual` (59 pemeriksaan lolos, termasuk alur konfirmasi admin), 18 Des 2026. Tidak memanggil SumoPod.

## Pembayaran langganan (manual lewat QRIS)

Saat ini langganan dibayar ke QRIS pengelola (`MODE=manual`), belum lewat SumoPod:

1. Pengguna menekan tombol bayar, muncul QRIS, nominal dengan kode unik 1 sampai 99 (untuk mencocokkan mutasi), dan hitung mundur 10 menit.
2. Waktu habis: gambar QR hilang, muncul tombol **Refresh QR** (tagihan baru 10 menit) dan **Saya sudah bayar**.
3. Setelah bayar, pengguna menekan **Cek pembayaran**. Status jadi "menunggu konfirmasi"; **belum** aktif, karena QRIS statis tidak memberi tahu aplikasi bahwa ada yang membayar.
4. Pengelola membuka `/admin/pembayaran`, memasukkan `ADMIN_TOKEN`, mencocokkan nominal dengan mutasi, lalu menekan Konfirmasi. Baru setelah itu layar "Pembayaran berhasil" tampil dan semua fitur terbuka.
5. Tombol **Batalkan langganan** di menu Akun langsung menonaktifkan fitur berbayar (sisa masa aktif tidak dikembalikan).

Gambar QRIS ada di `publik/qris.jpg` dan ikut tersimpan di repo supaya aplikasi langsung menampilkan QR setelah diunduh dari GitHub. Isinya memuat identitas merchant pemilik QRIS, dan repo yang dibuat public berarti QRIS itu bisa dilihat siapa pun; ganti berkasnya dengan QRIS milikmu sendiri bila dipakai orang lain. Hitung mundur dan penyembunyian gambar hanya di tampilan: gambar tetap bisa dibuka lewat `/qris.jpg`.

`MODE=simulasi` (hanya localhost): tombol "Cek pembayaran" langsung berhasil, untuk demo lokal. `MODE=sandbox` atau `live` memakai SumoPod dan webhook seperti sebelumnya.

## Sebelum tayang

1. `npx wrangler d1 create ojolbersih`, ganti `database_id` di `wrangler.jsonc`.
2. `npx wrangler d1 migrations apply ojolbersih --remote`.
3. Ganti `publik/qris.jpg` dengan QRIS milikmu bila perlu.
4. `npx wrangler secret put ADMIN_TOKEN` (teks acak panjang, hanya untuk pengelola).
5. `npx wrangler deploy`.
6. Untuk SumoPod nanti: `SUMOPOD_API_KEY` dan `WEBHOOK_TOKEN` sebagai secret, ubah `MODE`, dan atur Webhook URL ke `<alamat>/webhook/sumopod`.

## Belum ada

- Validasi ke pengemudi (Form E) dan harga yang mau dibayar.
- Uji ke SumoPod Sandbox sungguhan (pembayaran manual belum dicoba dengan uang sungguhan).
- Konfirmasi otomatis: QRIS statis tidak punya webhook, jadi pengelola mengonfirmasi manual.
- Lupa kata sandi dan verifikasi email.
- Impor otomatis dari aplikasi ojol (tidak ada dan tidak direncanakan; aplikasi tidak pernah meminta kata sandi aplikasi ojol).
- Pemeriksaan kode oleh penanggung jawab.

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain
- [ ] Sudah dicoba satu orang di luar kelompok
- [x] Tidak ada kunci atau data pengguna sungguhan di folder
