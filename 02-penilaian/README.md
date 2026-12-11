# TK2: Riset Pesaing, Matriks, Top 5

**Status: kerangka. Belum ada data.** Mulai setelah `01-riset/saring-20.md` selesai.

## Urutan kerja

1. Sepakati urutan bobot di sheet `Bobot` pada [matriks.xlsx](matriks.xlsx), isi alasannya, commit **sebelum** menilai.
2. [Aturan pemenang](aturan-pemenang.md): sepakati dan commit sebelum pemasaran dimulai.
3. [Riset pesaing](riset-pesaing.md): sekitar 4 kandidat per orang.
4. Sheet `Putaran1`: skor 1 sampai 5 per sel, tiap skor disertai alasan yang merujuk bukti.
5. [Form validasi](form-validasi.md) dan [tiga form siap pakai](validasi/README.md) untuk 8 teratas: 3 sampai 5 calon pengguna per kandidat, lalu [ringkasan validasi](ringkasan-validasi.md).
6. Sheet `Akhir`: isi kolom Revisi hanya untuk skor yang berubah karena validasi, beserta alasannya.
7. [Uji sensitivitas](uji-sensitivitas.md) dari sheet `Sensitivitas`.
8. [Keputusan Top 5](keputusan-top5.md) dan [KENAPA-KAMI v2](template-kenapa-kami-v2.md).

## Catatan matriks

- Isi sel kuning. Nama kandidat cukup diisi di `Putaran1`; jangan mengurutkan ulang baris.
- Skor berbobot baru muncul bila 6 skor terisi dan peringkat bobot 1 sampai 6 tanpa kembar.
- Risiko: **5 = risiko rendah**.
- Peringkat bisa seri, sehingga tanda "Ya" bisa lebih dari 8 atau 5. Putuskan dengan alasan tertulis.
- Ekspor ke Google Sheets boleh; cantumkan tautan aslinya di sini: [ISI]

## Daftar periksa Release `tugas-2`

Paling lambat 23.59 WIB, sehari sebelum pertemuan 3.

- [x] Riset pesaing dengan tangkapan layar di `bukti/` (ulasan bintang 1–3 belum dibaca)
- [ ] Matriks putaran 1 dan akhir, tautan Sheets asli dicantumkan
- [ ] Ringkasan validasi tanpa data pribadi
- [ ] Uji sensitivitas dan keputusan Top 5
- [ ] Aturan pemenang
- [ ] `KENAPA-KAMI.md` v2 untuk Top 5 (draf: tiap produk sudah 3 alternatif atau lebih; belum disetujui)
- [ ] Setiap kutipan ulasan cocok dengan tangkapan layarnya
- [ ] Form validasi memuat pemberitahuan data
- [ ] `LOG-AI.md` diperbarui
- [ ] Papan Status menautkan ke tag `tugas-2`
- [ ] Tidak ada tanda `[ISI` yang tersisa
