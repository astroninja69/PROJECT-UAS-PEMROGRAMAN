// KosTagih: pencatat tagihan sewa kos (Cloudflare Workers + D1, tanpa dependensi runtime).
// Dibuat dengan bantuan AI.
import { halaman, esc, rp } from "./ui.js";
import { alih, daftar, masuk, keluar, hapusAkun, penggunaDariSesi } from "./akun.js";
import { dasbor, buatTagihan, ubahLunas, halamanKos, halamanKamar, simpanKos, hapusKos, simpanKamar, hapusKamar, langgananAktif, GRATIS_KAMAR } from "./kos.js";
import { PAKET, langganan, webhook, kartuLangganan, halamanBayar, perbarui, cekBayar, konfirmasiBatal, batalkan, admin } from "./bayar.js";
import { donat, batang } from "./grafik.js";

const CONTOH = [[4, 0], [5, 0], [4, 1], [5, 0], [4, 1], [3, 2]].map(([l, b], i) => ({ periode: `2026-0${i + 4}`, lunas: l * 800000, belum: b * 800000 }));

const beranda = () => halaman("Beranda", `<div class="pahlawan"><h1>Tagihan kos tidak lagi tercecer</h1>
<p>Catat semua kos dan kamar sekali, buat tagihan tiap bulan dengan satu tombol, lihat siapa yang telat, dan ingatkan lewat WhatsApp.</p>
<a class="tombol" href="/daftar">Coba gratis sampai ${GRATIS_KAMAR} kamar</a></div>
<div class="kisi"><div class="kartu"><span class="ikon">🧾</span><b>Tagihan sekali klik</b></div><div class="kartu"><span class="ikon">📊</span><b>Grafik pemasukan</b></div><div class="kartu"><span class="ikon">💬</span><b>Pengingat WhatsApp</b></div></div>
<p class="kecil">Contoh tampilan (angka rekaan):</p>
<div class="dua"><div class="kartu"><h2>Status bulan ini</h2>${donat({ lunas: 2400000, belum: 800000, telat: 800000 })}</div>
<div class="kartu"><h2>6 bulan terakhir</h2>${batang(CONTOH).replace(/ href="[^"]*"/g, "")}</div></div>
<div class="kartu"><h2>Paket Dasar</h2><p>${rp(PAKET.dasar.harga)} per ${PAKET.dasar.hari} hari, kamar tanpa batas.</p></div>
<p class="catatan">Data yang disimpan: email, data kamar dan tagihan yang Anda isi (termasuk nama dan nomor WhatsApp penyewa bila diisi), dan riwayat pembayaran. Dipakai hanya untuk menjalankan layanan, dapat dilihat pengelola (Kelompok 4), dan bisa Anda hapus kapan saja dari menu Akun.</p>`);

async function akun(req, env, url, u) {
  const sampai = await langgananAktif(env, u.id);
  const { results } = await env.DB.prepare("SELECT order_id, jumlah, status, kadaluarsa FROM pembayaran WHERE user_id = ? ORDER BY dibuat DESC LIMIT 5").bind(u.id).all();
  const mode = env.MODE === "simulasi" ? `<p class="catatan">Mode SIMULASI (hanya lokal): tidak ada uang sungguhan.</p>` : env.MODE === "sandbox" ? `<p class="catatan">Mode Sandbox: pembayaran uji.</p>` : "";
  const galat = { sandi: "Kata sandi salah.", kunci: "Terlalu banyak percobaan. Coba lagi dalam 15 menit." }[url.searchParams.get("galat")];
  return halaman("Akun", `<h1>Akun</h1>${mode}<p>Masuk sebagai ${esc(u.email)}</p>
${kartuLangganan({ sampai, riwayat: results, kunci: "dasar", gratis: `Paket gratis (maksimal ${GRATIS_KAMAR} kamar).`, info: url.searchParams.get("batal") ? "Langganan dibatalkan. Fitur berbayar sudah nonaktif." : "" })}
<div class="kartu"><form method="post" action="/keluar"><button class="garis">Keluar</button></form></div>
<div class="kartu"><h2>Hapus akun</h2><p class="kecil">Semua kos, kamar, tagihan, dan riwayat dihapus permanen.</p>${galat ? `<p class="galat">${galat}</p>` : ""}
<form method="post" action="/akun/hapus"><label>Kata sandi<input name="sandi" type="password" required autocomplete="current-password"></label><button class="bahaya">Hapus akun</button></form></div>`, { masuk: true });
}

// Halaman yang butuh login: [metode, pola, penangan]
const RUTE = [
  ["GET", /^\/app$/, dasbor],
  ["GET", /^\/kos$/, halamanKos],
  ["GET", /^\/kos\/(\d+)$/, (req, env, url, u, id) => halamanKamar(req, env, url, u, Number(id))],
  ["GET", /^\/kamar$/, () => alih("/kos")],
  ["GET", /^\/akun$/, akun],
  ["POST", /^\/akun\/hapus$/, hapusAkun],
  ["POST", /^\/kos$/, simpanKos],
  ["POST", /^\/kos\/(\d+)$/, (req, env, url, u, id) => simpanKos(req, env, url, u, Number(id))],
  ["POST", /^\/kos\/(\d+)\/hapus$/, (req, env, url, u, id) => hapusKos(req, env, url, u, Number(id))],
  ["POST", /^\/kos\/(\d+)\/kamar$/, (req, env, url, u, id) => simpanKamar(req, env, url, u, { kosId: Number(id) })],
  ["POST", /^\/kamar\/(\d+)$/, (req, env, url, u, id) => simpanKamar(req, env, url, u, { id: Number(id) })],
  ["POST", /^\/kamar\/(\d+)\/hapus$/, (req, env, url, u, id) => hapusKamar(req, env, url, u, Number(id))],
  ["POST", /^\/tagihan\/buat$/, buatTagihan],
  ["POST", /^\/tagihan\/(\d+)\/lunas$/, (req, env, url, u, id) => ubahLunas(req, env, url, u, Number(id), true)],
  ["POST", /^\/tagihan\/(\d+)\/batal$/, (req, env, url, u, id) => ubahLunas(req, env, url, u, Number(id), false)],
  ["GET", /^\/bayar\/(ord_[a-f0-9]{20})$/, halamanBayar],
  ["POST", /^\/bayar\/(ord_[a-f0-9]{20})\/perbarui$/, perbarui],
  ["POST", /^\/bayar\/(ord_[a-f0-9]{20})\/cek$/, cekBayar],
  ["GET", /^\/langganan\/batal$/, konfirmasiBatal],
  ["POST", /^\/langganan\/batal$/, batalkan],
  ["POST", /^\/langganan\/([a-z]+)$/, langganan],
];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === "/webhook/sumopod") return await webhook(req, env);
      // Tolak POST dari situs lain.
      const asal = req.headers.get("origin");
      if (req.method === "POST" && asal && asal !== url.origin) return new Response("asal tidak sah", { status: 403 });
      if (p.startsWith("/admin/")) return await admin(req, env, url);
      if (p === "/") return beranda();
      if (p === "/sehat") return Response.json({ ok: true });
      if (p === "/daftar") return await daftar(req, env, url);
      if (p === "/masuk") return await masuk(req, env, url);
      if (p === "/keluar" && req.method === "POST") return await keluar(req, env, url);
      for (const [metode, pola, tangani] of RUTE) {
        const m = req.method === metode && p.match(pola);
        if (!m) continue;
        const u = await penggunaDariSesi(req, env);
        if (!u) return alih("/masuk");
        return await tangani(req, env, url, u, ...m.slice(1));
      }
      return halaman("Tidak ditemukan", "<h1>Tidak ditemukan</h1>", { status: 404 });
    } catch (err) {
      console.error("galat", err && err.message);
      return halaman("Galat", "<h1>Terjadi galat</h1><p>Coba lagi nanti.</p>", { status: 500 });
    }
  },
};
