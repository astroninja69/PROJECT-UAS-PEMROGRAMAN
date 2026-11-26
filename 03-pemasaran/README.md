# TK3: Lima Produk Versi Pertama dan Siap Dipasarkan

**Status: kerangka. Belum ada data.** Mulai setelah [keputusan Top 5](../02-penilaian/keputusan-top5.md).

## Urutan kerja per produk (oleh penanggung jawab)

1. Bangun satu fungsi inti di `produk-N/`, coba sendiri, lalu minta satu orang luar mencoba.
2. [Cek nama di PDKI](cek-pdki.md) **sebelum** nama dipakai; buat logo dan palet di `merek/`.
3. Salin [landing page](landing-template/index.html) ke `produk-N/landing/`, isi bagian `ISI`, tayangkan, uji satu pra-pesan lalu hapus data ujinya.
4. Buat [akun media sosial](akun.md) mode profesional atau bisnis, pasang tautan landing page.
5. Isi [kalender konten](kalender-konten.csv): 4 minggu, minimal 3 unggahan per minggu; tayangkan 3 unggahan minggu 1; ekspor ke PDF.
6. Isi [lembar metrik](metrik/metrik.csv) dengan angka dari statistik asli, simpan tangkapan layarnya di `metrik/`. Pasang alat hitung pengunjung di landing page.
7. Perbarui `KENAPA-KAMI.md` ke v3.

## Aturan konten

Dilarang: testimoni atau tokoh rekaan yang disajikan sebagai pengguna nyata, angka pengguna karangan, musik atau gambar berhak cipta tanpa izin, klaim "pasti" atau "nomor 1", nama atau logo mirip merek terdaftar.

Wajib: label konten AI sesuai aturan tiap platform, cek PDKI, akun profesional atau bisnis. Pembelian atau pra-pesan bisa dikembalikan bila produk tidak dilanjutkan.

## Daftar periksa Release `tugas-3`

- [ ] `produk-1/` sampai `produk-5/` dengan README dan tautan tayang
- [ ] Kelima tautan bisa dibuka dari HP orang lain
- [ ] Landing page: harga, tombol, pemberitahuan data
- [ ] Merek (PDF atau PNG), hasil cek PDKI, kalender PDF, tautan akun, metrik CSV
- [ ] 3 unggahan minggu 1 per produk sudah tayang
- [ ] `KENAPA-KAMI.md` v3
- [ ] Tidak ada kunci di kode atau riwayat commit; data pendaftar tidak di repo
- [ ] Tiap folder produk punya commit dari penanggung jawabnya
- [ ] Papan Status menautkan ke tag `tugas-3`
