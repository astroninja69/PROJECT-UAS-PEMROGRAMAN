// OjolBersih: pencatat pendapatan bersih pengemudi ojek online (Cloudflare Workers + D1, tanpa dependensi runtime).
// Dibuat dengan bantuan AI.
import { halaman, esc, rp } from "./ui.js";
import { alih, daftar, masuk, keluar, hapusAkun, penggunaDariSesi } from "./akun.js";
import { ringkasan, halamanCatat, simpanCatat, ubahCatatan, hapusCatatan, riwayat, simpanPengaturan, ekspor, langgananAktif, pengaturan, hariIni } from "./ojol.js";
import { PAKET, langganan, webhook, kartuLangganan, halamanBayar, perbarui, cekBayar, konfirmasiBatal, batalkan, admin } from "./bayar.js";
import { donat, batang } from "./grafik.js";

const CONTOH = [180, 220, 0, 160, 240, 205, 190, 0, 260, 230, 175, 210, 250, 195].map((v, i) => ({ label: i % 5 === 0 ? String(i + 1) : "", nilai: v * 1000, judul: "contoh" }));

const beranda = () => halaman("Beranda", `<div class="pahlawan"><h1>Berapa yang benar-benar masuk kantong?</h1>
<p>Catat order, potongan aplikasi, bensin, dan makan tiap hari. OjolBersih menghitung pendapatan bersih, per jam, dan per order.</p>
<a class="tombol" href="/daftar">Mulai gratis</a></div>
<div class="kisi"><div class="kartu"><span class="ikon">🧮</span><b>Bersih setelah semua biaya</b></div><div class="kartu"><span class="ikon">📊</span><b>Grafik harian</b></div><div class="kartu"><span class="ikon">🔧</span><b>Cadangan servis</b></div></div>
<p class="kecil">Contoh tampilan (angka rekaan):</p>
<div class="dua"><div class="kartu"><h2>Uang kotor pergi ke mana</h2>${donat([{ k: "bersih", nama: "Bersih untuk kantong", v: 3200000 }, { k: "potongan", nama: "Potongan aplikasi", v: 1200000 }, { k: "operasional", nama: "Bensin, makan, lain-lain", v: 1100000 }, { k: "cadangan", nama: "Cadangan servis", v: 400000 }], "53%", "jadi bersih")}</div>
<div class="kartu"><h2>Bersih per hari</h2>${batang(CONTOH)}</div></div>
<div class="kartu"><h2>Paket Pro</h2><p>${rp(PAKET.pro.harga)} per ${PAKET.pro.hari} hari: grafik 6 bulan dan ekspor CSV. Mencatat dan ringkasan bulanan gratis.</p></div>
<p class="catatan">Data yang disimpan: email dan catatan narik yang Anda isi, serta riwayat pembayaran. Dipakai hanya untuk menjalankan layanan, dapat dilihat pengelola (Kelompok 4), dan bisa Anda hapus kapan saja dari menu Akun. Hasil hitungan adalah perkiraan dari angka yang Anda isi, bukan angka resmi aplikasi.</p>`);

async function akun(req, env, url, u) {
  const sampai = await langgananAktif(env, u.id);
  const set = await pengaturan(env, u.id);
  const { results } = await env.DB.prepare("SELECT order_id, jumlah, status, kadaluarsa FROM pembayaran WHERE user_id = ? ORDER BY dibuat DESC LIMIT 5").bind(u.id).all();
  const mode = env.MODE === "simulasi" ? `<p class="catatan">Mode SIMULASI (hanya lokal): tidak ada uang sungguhan.</p>` : env.MODE === "sandbox" ? `<p class="catatan">Mode Sandbox: pembayaran uji.</p>` : "";
  const galat = { sandi: "Kata sandi salah.", kunci: "Terlalu banyak percobaan. Coba lagi dalam 15 menit.", isi: "Angka tidak valid." }[url.searchParams.get("galat")];
  const bulan = hariIni().slice(0, 7);
  return halaman("Akun", `<h1>Akun</h1>${mode}<p>Masuk sebagai ${esc(u.email)}</p>
<div class="kartu"><h2>Target dan servis</h2>${url.searchParams.get("tersimpan") ? `<p class="lunas lencana">Tersimpan</p>` : ""}${galat && galat === "Angka tidak valid." ? `<p class="galat">${galat}</p>` : ""}
<form method="post" action="/pengaturan"><label>Target bersih per bulan (Rp)<input name="target" type="number" min="0" max="100000000" step="10000" value="${set.target}"></label>
<label>Cadangan servis dan cicilan per hari narik (Rp)<input name="cadangan" type="number" min="0" max="1000000" step="1000" value="${set.cadangan}"></label>
<p class="kecil">Cadangan dipotong sekali untuk tiap hari yang ada catatannya. Isi sesuai biaya servis dan cicilan motor kamu sendiri.</p><button>Simpan</button></form></div>
${kartuLangganan({ sampai, riwayat: results, kunci: "pro", gratis: "Belum aktif (grafik 6 bulan dan ekspor CSV ada di paket Pro).", ekstra: `<a href="/ekspor.csv?bulan=${bulan}">Unduh CSV bulan ini</a>`, info: url.searchParams.get("batal") ? "Langganan dibatalkan. Fitur Pro sudah nonaktif." : "" })}
<div class="kartu"><form method="post" action="/keluar"><button class="garis">Keluar</button></form></div>
<div class="kartu"><h2>Hapus akun</h2><p class="kecil">Semua catatan dan riwayat dihapus permanen.</p>${galat && galat !== "Angka tidak valid." ? `<p class="galat">${galat}</p>` : ""}
<form method="post" action="/akun/hapus"><label>Kata sandi<input name="sandi" type="password" required autocomplete="current-password"></label><button class="bahaya">Hapus akun</button></form></div>`, { masuk: true });
}

const id = (fn) => (req, env, url, u, n) => fn(req, env, url, u, Number(n));
// Halaman yang butuh login: [metode, pola, penangan]
const RUTE = [
  ["GET", /^\/app$/, ringkasan],
  ["GET", /^\/catat$/, halamanCatat],
  ["POST", /^\/catat$/, simpanCatat],
  ["GET", /^\/riwayat$/, riwayat],
  ["POST", /^\/catatan\/(\d+)$/, id(ubahCatatan)],
  ["POST", /^\/catatan\/(\d+)\/hapus$/, id(hapusCatatan)],
  ["POST", /^\/pengaturan$/, simpanPengaturan],
  ["GET", /^\/ekspor\.csv$/, ekspor],
  ["GET", /^\/akun$/, akun],
  ["POST", /^\/akun\/hapus$/, hapusAkun],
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
