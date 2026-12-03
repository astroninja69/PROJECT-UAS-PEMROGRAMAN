# Kerangka SaaS bersama

Dasar untuk produk Top 5: akun, langganan, pembayaran QRIS lewat SumoPod, berjalan di Cloudflare Workers dengan database D1. Dibuat dengan bantuan AI (3 Des 2026). **Bukan produk jadi:** satu paket contoh (Rp25.000 per 30 hari) dan halaman polos.

## Yang sudah ada

| Bagian | Isi |
|---|---|
| Akun | Daftar, masuk, keluar; kata sandi di-hash PBKDF2 (100.000 putaran, batas Workers); sesi disimpan sebagai hash, cookie `HttpOnly` dan `SameSite=Lax` |
| Langganan | Tabel `langganan` dengan tanggal berakhir; paket didefinisikan di server, nominal tidak diterima dari pengguna |
| Pembayaran | Membuat pembayaran QRIS di SumoPod (`POST /api/v1/payments`, header `X-Api-Key`) |
| Webhook | `POST /webhook/sumopod` memeriksa `X-Webhook-Token` dengan perbandingan waktu-tetap, mencocokkan nominal, dan tahan terhadap pengiriman ulang |
| Mode | `simulasi` (hanya localhost, tanpa SumoPod), `sandbox`, `live` |

## Yang belum ada atau belum terbukti

- Uji asap lokal: 22 pemeriksaan lolos pada 3 Des 2026 (mode simulasi, wrangler 4.170.0). **Belum diuji ke SumoPod Sandbox sungguhan.** Bentuk balasan API (`payment_link_url`, `payment_id`) mengikuti dokumentasi; diuji hanya lewat mode simulasi dan webhook buatan.
- Verifikasi tanda tangan `svix-*` belum dibuat; yang dipakai opsi `X-Webhook-Token`.
- Refund dan pembatalan langganan belum ada (deck TK3 mewajibkan pra-pesan bisa dikembalikan; SumoPod tidak menyebut refund).
- Pembatasan percobaan masuk (rate limit), reset kata sandi, dan verifikasi email belum ada.
- Belum ada penghapusan data akun atas permintaan.

## Menjalankan di laptop

```powershell
cd kerangka-saas
npm install
Copy-Item .dev.vars.example .dev.vars   # lalu isi WEBHOOK_TOKEN dengan teks acak panjang
npm run migrasi:lokal
npm run dev
```

Di terminal lain: `npm run uji`. Uji ini memakai mode simulasi dan nggak memanggil layanan luar.

## Sebelum deploy ke Cloudflare

1. `wrangler d1 create kerangka-saas`, ganti `database_id` di `wrangler.jsonc`.
2. `wrangler d1 migrations apply kerangka-saas --remote`.
3. Simpan rahasia sebagai secret Cloudflare, **bukan** di berkas: `wrangler secret put SUMOPOD_API_KEY` dan `wrangler secret put WEBHOOK_TOKEN`.
4. Atur Webhook URL di dasbor SumoPod ke `https://<alamat-worker>/webhook/sumopod` dan token yang sama.
5. Uji penuh di Sandbox; hanya setelah itu ajukan akses Live.
