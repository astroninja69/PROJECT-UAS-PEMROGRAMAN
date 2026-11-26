# Alur GitHub TK1

1. Ketua: buat repo `[kelas]-k4-[nama-proyek]` (boleh privat), centang pembuatan README, lalu undang akun pemantau dosen dan semua anggota (Settings > Collaborators). Undangan berlaku 7 hari.
2. Tiap anggota: terima undangan, samakan `git config user.email` dengan email akun GitHub, buat satu commit kecil.
3. Buat Issue, isi Assignees, kerjakan di branch sendiri.

| Issue | Branch | Penanggung jawab |
|---|---|---|
| TK1: Paket Dasar | paket-dasar | Dzaki |
| TK1: 10 masalah Dzaki | masalah-dzaki | Dzaki |
| TK1: 10 masalah Ramadhan | masalah-ramadhan | Ramadhan |
| TK1: 10 masalah Doni | masalah-doni | Doni |
| TK1: 10 masalah Radli | masalah-radli | Radli |
| TK1: 10 masalah Prasetyo | masalah-prasetyo | Prasetyo |
| TK1: saring ke 20 dan KENAPA-KAMI v1 | saring-20 | Dzaki |

Kriteria gugur di `saring-20.md` di-commit sebelum daftar masalah digabung.

4. Buka Pull Request, tulis `Closes #nomor`, pilih minimal satu reviewer lain. Penulis tidak menyetujui PR sendiri.
5. Setelah disetujui: Merge, lalu Delete branch.
6. Ketua: Releases > Draft a new release > tag `tugas-1`, target `main`, judul "Tugas Kecil 1 - Kelompok 4", isi daftar berkas dan penanggung jawab, Publish.

## Daftar periksa sebelum Release

- [ ] Paket Dasar lengkap
- [ ] Satu berkas masalah per anggota, total minimal 50
- [ ] `saring-20.md` dengan kriteria gugur di bagian atas
- [ ] `KENAPA-KAMI.md` v1
- [ ] Papan Status menautkan ke versi tag
- [ ] Tiap anggota sudah commit dari akunnya sendiri
- [ ] Tidak ada kunci rahasia, nama, atau nomor HP narasumber
- [ ] Setiap kutipan ulasan cocok dengan tangkapan layarnya
- [ ] Tidak ada isian kosong yang tersisa
- [ ] Tag tertulis tepat `tugas-1`, terbit sebelum 23.59 WIB

Setelah terbit: jangan memindah tag, jangan force push.
