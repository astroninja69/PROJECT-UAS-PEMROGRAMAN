# Harness

**Status: harness sudah dipilih, pengujian sambungan belum selesai.**

Harness: **Claude Code** (aplikasi desktop), dipakai Dzaki. Diputuskan 27 Nov 2026.

## Pemeriksaan 5 syarat

| Syarat | Status | Bukti |
|---|---|---|
| 1. Mendukung Agent Skills (`SKILL.md`) | Terpenuhi (menurut dokumentasi, dicek 27 Nov 2026) | https://code.claude.com/docs/en/skills ; skill proyek disimpan di `.claude/skills/<nama>/SKILL.md` |
| 2. Tersambung ke GitHub (AI membuat commit dan push) | Terpenuhi (27 Nov 2026; login GitHub dilakukan Dzaki) | https://github.com/astroninja69/lp-k04-50-masalah/commit/89bae91 |
| 3. Ada file instruksi proyek | `CLAUDE.md` yang memuat `AGENTS.md`; belum diuji | [ISI: tanyakan "apa aturan kunci rahasia di proyek ini?"] |
| 4. Tersambung ke satu aplikasi kerja | Belum diuji (usulan: Google Sheets) | [ISI: `bukti/harness-sheets.png`] |
| 5. Tidak wajib berbayar | **Tidak terpenuhi** untuk Claude Code lewat paket claude.ai | Lihat catatan biaya |

## Catatan biaya (dicek 27 Nov 2026)

- Claude Code memerlukan akun Pro, Max, Ultra, Team, Enterprise, atau Console; paket gratis claude.ai tidak mencakupnya. Dokumentasi juga menyebut penyedia pihak ketiga (Amazon Bedrock, Google Cloud, Microsoft Foundry). Sumber: https://code.claude.com/docs/en/setup dan https://claude.com/pricing
- Kelompok memakai Claude Code melalui akun yang dimiliki Dzaki. Paket yang dipakai: [ISI: nama paket dan biaya].
- Syarat 5 perlu dikonfirmasi ke dosen: [ISI: jawaban dosen dan tanggalnya].

## Alur cadangan bila konektor gagal

Ekspor CSV, simpan di repo, AI membaca CSV, hasil diimpor kembali ke Sheets.
