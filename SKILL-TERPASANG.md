# Skill Terpasang

Dipasang dan diuji 27 Nov 2026 di `.claude/skills/`. Pemeriksaan dibantu AI.

| Skill dan sumber | Lisensi | Periksa keamanan | Hasil uji (tanpa vs dengan skill) | Keputusan |
|---|---|---|---|---|
| user-research, https://github.com/anthropics/knowledge-work-plugins/tree/main/design/skills/user-research @ 4fa3cb9 (24 Feb 2026), sekitar 37.000 bintang repo | Apache 2.0 (`LICENSE` di folder; ada teks tambahan tak terkait di ujung berkas) | Hanya teks, tanpa skrip | Tanpa: [form-validasi.md](02-penilaian/form-validasi.md), 5 pertanyaan umum. Dengan: [panduan laundry](00-admin/uji-skill/user-research-panduan-validasi-laundry.md), ada pembagian waktu, gali lanjut, dan cara merangkum | Dipasang |
| xlsx, https://github.com/anthropics/skills/tree/main/skills/xlsx @ e4bb5d9 (16 Nov 2026), sekitar 200.900 bintang repo | Apache 2.0 (`LICENSE.txt`) | `SKILL.md` dibaca. Skrip dipindai pola jaringan, token, dan hapus berkas: tidak ditemukan kirim data atau minta token; hanya menghapus berkas sementaranya. `soffice.py` bagian awal dibaca (menjalankan LibreOffice, di Linux terbatas dapat mengompilasi pustaka kecil). Berkas `validators/` hanya dipindai | Tanpa: [matriks.xlsx](02-penilaian/matriks.xlsx), huruf bawaan, tanpa lembar keterangan. Dengan: [saring-20.xlsx](01-riset/saring-20.xlsx), Arial, sel isian kuning, ringkasan berumus, ada keterangan. `recalc.py` **gagal** di Windows (`socket` tanpa `AF_UNIX`, LibreOffice juga tidak terpasang); angka dicek lewat Excel: total 50, 20 lolos | Dipasang; skrip hitung ulang tidak bisa dipakai di laptop ini |
| brainstorming, https://github.com/obra/superpowers/tree/main/skills/brainstorming @ 22f0b46 (3 Nov 2026) | MIT | Menjalankan server lokal dan memuat gambar dari luar | Tidak diuji | Tidak dipasang |

Batasan uji: pembanding "tanpa skill" adalah berkas yang dibuat sebelum skill dipasang, dengan tugas yang mirip tetapi tidak persis sama.
