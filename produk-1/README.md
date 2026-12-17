# Produk 1: KosTagih

**Status: versi pertama dibuat 11 Des 2026 (dengan bantuan AI), belum tayang.** Masalah nomor 51 (tagihan sewa kos). Nama sementara, belum dicek di PDKI.

Fungsi inti (satu kalimat): pemilik satu atau beberapa kos membuat tagihan sewa semua kamar tiap bulan, melihat siapa yang telat, dan mengingatkan lewat WhatsApp.
Penanggung jawab: Dzaki Rizky Widiyarko (draf Top 5)
Bentuk: aplikasi web SaaS (Cloudflare Workers dan D1)

Coba sekarang: belum ada tautan tayang

## Cara pakai

1. Daftar dengan email dan kata sandi.
2. Di menu **Kos**, tambah kos (bisa lebih dari satu), lalu di dalamnya isi nama kamar, sewa per bulan, dan tanggal jatuh tempo. Nama dan nomor WhatsApp penyewa boleh dikosongkan.
3. Di menu **Tagihan**, tekan **Buat tagihan** untuk bulan berjalan. Pilih nama kos di atas halaman untuk melihat satu kos saja.
4. Tekan **Ingatkan lewat WhatsApp** untuk yang belum bayar, lalu **Tandai lunas** setelah uang diterima.

Gratis sampai 3 kamar (dihitung dari semua kos). Paket Dasar Rp25.000 per 30 hari untuk kamar tanpa batas (harga uji, belum divalidasi).

## Menjalankan di laptop

```powershell
cd produk-1
npm install
Copy-Item .dev.vars.example .dev.vars   # isi WEBHOOK_TOKEN dan ADMIN_TOKEN dengan teks acak panjang
npm run migrasi:lokal
npm run dev
```

Di terminal lain: `npm run uji`. Jalankan dua kali: sekali dengan `MODE=simulasi` di `.dev.vars` (49 pemeriksaan lolos) dan sekali dengan `MODE=manual` (54 pemeriksaan lolos, termasuk alur konfirmasi admin), 18 Des 2026. Tidak memanggil SumoPod.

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

1. `npx wrangler d1 create kostagih`, ganti `database_id` di `wrangler.jsonc`.
2. `npx wrangler d1 migrations apply kostagih --remote`.
3. Ganti `publik/qris.jpg` dengan QRIS milikmu bila perlu.
4. `npx wrangler secret put ADMIN_TOKEN` (teks acak panjang, hanya untuk pengelola).
5. `npx wrangler deploy`.
6. Untuk SumoPod nanti: `SUMOPOD_API_KEY` dan `WEBHOOK_TOKEN` sebagai secret, ubah `MODE`, dan atur Webhook URL ke `<alamat>/webhook/sumopod`.

## Belum ada

- Uji ke SumoPod Sandbox sungguhan (pembayaran manual belum dicoba dengan uang sungguhan).
- Konfirmasi otomatis: QRIS statis tidak punya webhook, jadi pengelola mengonfirmasi manual.
- Pengembalian dana pra-pesan (SumoPod tidak menyebut refund).
- Lupa kata sandi dan verifikasi email.
- Pengingat otomatis; pengingat WhatsApp dikirim manual oleh pemilik kos.

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain
- [ ] Sudah dicoba satu orang di luar kelompok
- [x] Tidak ada kunci atau data pengguna sungguhan di folder
