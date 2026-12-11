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
Copy-Item .dev.vars.example .dev.vars   # isi WEBHOOK_TOKEN dengan teks acak panjang
npm run migrasi:lokal
npm run dev
```

Di terminal lain: `npm run uji` (mode simulasi, tidak memanggil SumoPod). 35 pemeriksaan lolos pada 11 Des 2026.

## Sebelum tayang

1. `npx wrangler d1 create kostagih`, ganti `database_id` di `wrangler.jsonc`.
2. `npx wrangler d1 migrations apply kostagih --remote`.
3. `npx wrangler secret put SUMOPOD_API_KEY` dan `npx wrangler secret put WEBHOOK_TOKEN`.
4. `npx wrangler deploy`, lalu atur Webhook URL SumoPod ke `<alamat>/webhook/sumopod`.

## Belum ada

- Uji ke SumoPod Sandbox sungguhan.
- Pengembalian dana pra-pesan (SumoPod tidak menyebut refund).
- Lupa kata sandi dan verifikasi email.
- Pengingat otomatis; pengingat WhatsApp dikirim manual oleh pemilik kos.

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain
- [ ] Sudah dicoba satu orang di luar kelompok
- [x] Tidak ada kunci atau data pengguna sungguhan di folder
