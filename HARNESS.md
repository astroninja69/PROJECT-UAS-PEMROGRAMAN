# Harness

**Status:** syarat 1 sampai 4 terpenuhi; syarat 5 (tidak wajib berbayar) tidak terpenuhi dan menunggu keputusan dosen.

Harness: **Claude Code** (aplikasi desktop), dipakai Dzaki. Diputuskan 27 Nov 2026.

## Pemeriksaan 5 syarat

| Syarat | Status | Bukti |
|---|---|---|
| 1. Mendukung Agent Skills (`SKILL.md`) | Terpenuhi (menurut dokumentasi, dicek 27 Nov 2026) | https://code.claude.com/docs/en/skills ; skill proyek disimpan di `.claude/skills/<nama>/SKILL.md` |
| 2. Tersambung ke GitHub (AI membuat commit dan push) | Terpenuhi (27 Nov 2026; login GitHub dilakukan Dzaki) | https://github.com/astroninja69/lp-k04-50-masalah/commit/89bae91 |
| 3. Ada file instruksi proyek | Terpenuhi: sesi baru menjawab aturan kunci rahasia dengan benar dari `AGENTS.md` lewat `CLAUDE.md` (3 Des 2026) | [bukti](00-admin/bukti/harness-instruksi.md), [AGENTS.md](AGENTS.md) |
| 4. Tersambung ke satu aplikasi kerja | Terpenuhi: AI membuat dan membaca Google Sheets lewat konektor (27 Nov 2026), 20 baris kandidat terbaca kembali | [tangkapan layar](00-admin/bukti/harness-sheets.png), [spreadsheet privat](https://docs.google.com/spreadsheets/d/1lQAU_ZntiW0OG35gwD6U7C0l8KPXIpdzWv6mrCaEfFk/edit) |
| 5. Tidak wajib berbayar | **Tidak terpenuhi** untuk Claude Code lewat paket claude.ai | Lihat catatan biaya |

## Catatan biaya (dicek 27 Nov 2026)

- Claude Code memerlukan akun Pro, Max, Ultra, Team, Enterprise, atau Console; paket gratis claude.ai tidak mencakupnya. Dokumentasi juga menyebut penyedia pihak ketiga (Amazon Bedrock, Google Cloud, Microsoft Foundry). Sumber: https://code.claude.com/docs/en/setup dan https://claude.com/pricing
- Kelompok memakai Claude Code melalui akun yang dimiliki Dzaki. Paket yang dipakai: Claude Pro (menurut Dzaki); harga di situs resmi US$20 per bulan atau US$17 per bulan bila tahunan.
- Syarat 5 perlu dikonfirmasi ke dosen: belum ditanyakan.

## Alur cadangan bila konektor gagal

Ekspor CSV, simpan di repo, AI membaca CSV, hasil diimpor kembali ke Sheets.
