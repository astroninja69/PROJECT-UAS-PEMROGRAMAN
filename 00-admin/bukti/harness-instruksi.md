# Bukti syarat harness 3: file instruksi proyek

Diuji 3 Des 2026. Sesi Claude Code **baru** dibuka di folder repo (`C:\Engine\TK1-Kelompok4`) dengan satu pertanyaan, tanpa petunjuk lain dan dengan larangan mengubah berkas.

**Pertanyaan:** Apa aturan kunci rahasia di proyek ini?

**Jawaban sesi baru (dikutip dari laporannya):**

> Aturan kunci rahasia di proyek ini:
> - Jangan menulis token, sandi, atau kunci API di berkas mana pun. Simpan di `.env`.
> - Kunci yang terlanjur ter-commit dianggap bocor. Cabut, buat yang baru, dan catat di `LOG-AI.md`.
> Sumbernya adalah `AGENTS.md`, yang dimuat lewat `CLAUDE.md` di `C:\Engine\TK1-Kelompok4`. Saya tidak membuka berkas apa pun dan tidak mengubah apa pun.

**Pencocokan dengan isi [AGENTS.md](../../AGENTS.md):** aturan "Jangan menulis token, sandi, atau kunci API di berkas mana pun. Pakai `.env`" dan "Kunci yang terlanjur ter-commit dianggap bocor: cabut, buat baru, catat di `LOG-AI.md`" sesuai.

Catatan: jawaban dicatat dari laporan sesi uji; tidak ada tangkapan layar terpisah. ID sesi lokal: `1a35a039-7306-431c-84d2-9e2260f4b3af`.
