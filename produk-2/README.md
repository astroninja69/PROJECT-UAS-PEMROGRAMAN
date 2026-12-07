# Produk 2: Sisa Untung

**Status: versi pertama dibuat 7 Des 2026 (dengan bantuan AI), belum tayang.** Masalah nomor 28 (biaya marketplace berlapis membuat margin tipis). Nama belum dipakai di PDKI menurut pencarian kata kunci 7 Des 2026, lihat [cek-pdki.md](../03-pemasaran/cek-pdki.md).

Fungsi inti (satu kalimat): menghitung untung bersih per produk setelah potongan marketplace, lalu menyimpan daftar produk supaya produk yang rugi dan harga jual minimumnya langsung terlihat.
Penanggung jawab: Doni Sulistiyawan (usulan 7 Des 2026, menunggu persetujuan kelompok)
Bentuk: web (satu berkas HTML, jalan di peramban HP dan laptop)

Coba sekarang: [ISI: tautan tayang]

## Cara pakai

1. Buka `index.html` di peramban.
2. Isi nama produk, harga jual, modal, dan potongan yang tertulis di pusat penjual toko Anda (persen biaya admin dan program, biaya tetap per pesanan).
3. Lihat untung bersih, margin, dan harga jual minimum untuk target untung. Angka merah berarti rugi.
4. Tekan **Simpan ke daftar** untuk membandingkan beberapa produk, atau **Unduh daftar (CSV)** untuk dibuka di lembar kerja.

## Menjalankan di laptop

Buka `produk-2/index.html` langsung di peramban; tidak perlu instalasi. Uji rumus: `node produk-2/uji.mjs` (5 uji, lolos pada 7 Des 2026).

## Kenapa bukan kalkulator gratis biasa

Kalkulator margin sekali pakai sudah ada gratis di web (lihat [riset-pesaing.md](../02-penilaian/riset-pesaing.md)). Nilai yang ingin diuji untuk berlangganan: **daftar produk tersimpan per akun** dan **peringatan saat biaya platform berubah sehingga produk jadi rugi**. Bagian itu belum dibangun.

## Belum ada

- Akun dan penyimpanan di server (rencana: pakai `kerangka-saas/`); sekarang daftar hanya tersimpan di peramban.
- Peringatan perubahan biaya platform.
- Preset biaya per platform: sengaja tidak diisi karena tarif berbeda per kategori dan berubah; pengguna mengisi sendiri.
- Tautan tayang dan form pra-pesan.
- Validasi ke penjual (Form D, lihat [validasi-doni.md](../02-penilaian/validasi/validasi-doni.md)).

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain
- [ ] Sudah dicoba satu orang di luar kelompok
- [x] Tidak ada kunci atau data pengguna sungguhan di folder
# Produk 2: [ISI: nama]

**Status: belum dibangun** (menunggu keputusan Top 5).

Fungsi inti (satu kalimat): [ISI]
Penanggung jawab: [ISI]
Bentuk: web atau PWA (bawaan), APK, atau installer desktop: [ISI]

Coba sekarang: [ISI: tautan tayang]

## Cara pakai (3 sampai 5 langkah)

1. [ISI]
2. [ISI]
3. [ISI]

## Menjalankan di laptop

[ISI]

## Belum ada

[ISI]

## Cek sebelum commit

- [ ] Tautan bisa dibuka dari HP orang lain
- [ ] Sudah dicoba satu orang di luar kelompok
- [ ] Tidak ada kunci atau data pengguna sungguhan di folder
