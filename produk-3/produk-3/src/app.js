// KasPanitia: pencatat kas kepanitiaan dan draf LPJ. Satu penangan untuk semua rute (Vercel Function).
import { halaman, esc } from "./ui.js";
import { alih, daftar, masuk, keluar, hapusAkun, penggunaDariSesi } from "./akun.js";
import { daftarKegiatan, tambahKegiatan, dasbor, pengaturan, simpanPengaturan, hapusKegiatan, tambahPos, ubahPos, hapusPos,
  tambahTransaksi, halamanTransaksi, simpanTransaksi, hapusTransaksi, lpj, ekspor, GRATIS_KEGIATAN, GRATIS_TRANSAKSI } from "./kegiatan.js";
import { PAKET, mulai, halamanBayar, bayarSimulasi, konfirmasiBatal, batalkan, kartuLangganan, webhook } from "./bayar.js";
import { ambilDb } from "./db.js";
import { rp } from "./ui.js";

const beranda = () => halaman("Beranda", `<div class="pahlawan"><h1>Kas panitia rapi, LPJ tidak lagi bikin begadang</h1>
<p>Catat pemasukan dan pengeluaran kegiatan, tandai bukti nota, pantau realisasi tiap pos anggaran, lalu cetak draf LPJ dalam satu klik.</p>
<a class="tombol" href="/daftar">Coba gratis</a></div>
<div class="kisi"><div class="kartu"><span class="ikon">📒</span><b>Kas per kegiatan</b><p class="kecil">Pemasukan, pengeluaran, dan saldo selalu terhitung.</p></div>
<div class="kartu"><span class="ikon">🧾</span><b>Lacak bukti nota</b><p class="kecil">Pengeluaran tanpa bukti ditandai sebelum LPJ diperiksa.</p></div>
<div class="kartu"><span class="ikon">📄</span><b>Draf LPJ otomatis</b><p class="kecil">Rekap, anggaran vs realisasi, dan tanda tangan siap cetak.</p></div></div>
<div class="kartu"><h2>Harga</h2><p>Gratis: ${GRATIS_KEGIATAN} kegiatan dan ${GRATIS_TRANSAKSI} transaksi. Paket Dasar ${rp(PAKET.dasar.harga)} per ${PAKET.dasar.hari} hari untuk kegiatan dan transaksi tanpa batas serta ekspor CSV (harga uji).</p></div>
<p class="catatan">Data yang disimpan: email, serta kegiatan, anggaran, transaksi, dan tautan bukti yang Anda isi (termasuk nama ketua dan bendahara bila diisi), dan riwayat pembayaran. Dipakai hanya untuk menjalankan layanan, dapat dilihat pengelola (Kelompok 4), dan bisa Anda hapus kapan saja dari menu Akun. Jangan memasukkan data pribadi orang lain yang tidak perlu.</p>`);

async function akun(c) {
  const mode = c.env.MODE === "simulasi" ? `<p class="catatan">Mode SIMULASI (hanya lokal): tidak ada uang sungguhan.</p>` : c.env.MODE === "sandbox" ? `<p class="catatan">Mode Sandbox: pembayaran uji.</p>` : "";
  const galat = { sandi: "Kata sandi salah.", kunci: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." }[c.url.searchParams.get("galat")];
  return halaman("Akun", `<h1>Akun</h1>${mode}<p>Masuk sebagai ${esc(c.u.email)}</p>
${await kartuLangganan(c, c.url.searchParams.get("batal") ? "Langganan dibatalkan. Fitur berbayar sudah nonaktif." : "")}
<div class="kartu"><form method="post" action="/keluar"><button class="garis">Keluar</button></form></div>
<div class="kartu"><h2>Hapus akun</h2><p class="kecil">Semua kegiatan, transaksi, dan riwayat dihapus permanen.</p>${galat ? `<p class="galat">${galat}</p>` : ""}
<form method="post" action="/akun/hapus"><label>Kata sandi<input name="sandi" type="password" required autocomplete="current-password"></label><button class="bahaya">Hapus akun</button></form></div>`, { masuk: true });
}

const n = (x) => Number(x);
// Rute yang butuh login: [metode, pola, penangan(c, ...param)]
const RUTE = [
  ["GET", /^\/app$/, daftarKegiatan],
  ["GET", /^\/akun$/, akun],
  ["POST", /^\/akun\/hapus$/, hapusAkun],
  ["POST", /^\/kegiatan$/, tambahKegiatan],
  ["GET", /^\/kegiatan\/(\d+)$/, (c, id) => dasbor(c, n(id))],
  ["GET", /^\/kegiatan\/(\d+)\/pengaturan$/, (c, id) => pengaturan(c, n(id))],
  ["POST", /^\/kegiatan\/(\d+)\/pengaturan$/, (c, id) => simpanPengaturan(c, n(id))],
  ["POST", /^\/kegiatan\/(\d+)\/hapus$/, (c, id) => hapusKegiatan(c, n(id))],
  ["GET", /^\/kegiatan\/(\d+)\/lpj$/, (c, id) => lpj(c, n(id))],
  ["GET", /^\/kegiatan\/(\d+)\/ekspor\.csv$/, (c, id) => ekspor(c, n(id))],
  ["POST", /^\/kegiatan\/(\d+)\/pos$/, (c, id) => tambahPos(c, n(id))],
  ["POST", /^\/pos\/(\d+)$/, (c, id) => ubahPos(c, n(id))],
  ["POST", /^\/pos\/(\d+)\/hapus$/, (c, id) => hapusPos(c, n(id))],
  ["POST", /^\/kegiatan\/(\d+)\/transaksi$/, (c, id) => tambahTransaksi(c, n(id))],
  ["GET", /^\/transaksi\/(\d+)$/, (c, id) => halamanTransaksi(c, n(id))],
  ["POST", /^\/transaksi\/(\d+)$/, (c, id) => simpanTransaksi(c, n(id))],
  ["POST", /^\/transaksi\/(\d+)\/hapus$/, (c, id) => hapusTransaksi(c, n(id))],
  ["GET", /^\/bayar\/(ord_[a-f0-9]{20})$/, (c, id) => halamanBayar(c, id)],
  ["POST", /^\/bayar\/(ord_[a-f0-9]{20})\/simulasi$/, (c, id) => bayarSimulasi(c, id)],
  ["GET", /^\/langganan\/batal$/, konfirmasiBatal],
  ["POST", /^\/langganan\/batal$/, batalkan],
  ["POST", /^\/langganan\/([a-z]+)$/, (c, kunci) => mulai(c, kunci)],
];

export async function tangani(req, env) {
  const url = new URL(req.url);
  const p = url.pathname;
  try {
    if (p === "/sehat") return Response.json({ ok: true });
    // Tolak POST dari situs lain (webhook dikecualikan: server ke server, dijaga token).
    const asal = req.headers.get("origin");
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
    if (req.method === "POST" && p !== "/webhook/sumopod" && asal) {
      let asalHost = "";
      try { asalHost = new URL(asal).host; } catch { /* asal tidak valid */ }
      if (asalHost !== host) return new Response("asal tidak sah", { status: 403 });
    }
    const c = { req, url, env, db: await ambilDb(env), u: null };
    if (p === "/webhook/sumopod") return await webhook(c);
    if (p === "/") return beranda();
    if (p === "/daftar") return await daftar(c);
    if (p === "/masuk") return await masuk(c);
    if (p === "/keluar" && req.method === "POST") return await keluar(c);
    for (const [metode, pola, tangani] of RUTE) {
      const m = req.method === metode && p.match(pola);
      if (!m) continue;
      c.u = await penggunaDariSesi(c);
      if (!c.u) return alih("/masuk");
      return await tangani(c, ...m.slice(1));
    }
    return halaman("Tidak ditemukan", "<h1>Tidak ditemukan</h1><p><a href=\"/\">Beranda</a></p>", { status: 404 });
  } catch (err) {
    console.error("galat", err?.message);
    if (err?.kode === "BELUM_DIATUR") return halaman("Belum siap", "<div class=\"kartu sempit\"><h1>Server belum siap</h1><p>Database belum dihubungkan. Pengelola perlu mengisi DATABASE_URL di pengaturan Vercel.</p></div>", { status: 503 });
    return halaman("Galat", "<h1>Terjadi galat</h1><p>Coba lagi nanti. Bila terus berulang, hubungi pengelola.</p>", { status: 500 });
  }
}
