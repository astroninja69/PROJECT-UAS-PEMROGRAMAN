// Kamar, tagihan bulanan, dan pengingat.
import { halaman, esc, rp } from "./ui.js";
import { alih, formData, sekarang } from "./akun.js";
import { donat, batang } from "./grafik.js";

export const GRATIS_KAMAR = 3;

// Tanggal hari ini dalam WIB, format YYYY-MM-DD.
export const hariIni = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const namaPeriode = (p) => `${BULAN[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`;
const tanggal = (d) => `${Number(d.slice(8))} ${BULAN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const geser = (p, n) => {
  const d = new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5)) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};
const periodeSah = (p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p || "");

export async function langgananAktif(env, userId) {
  const l = await env.DB.prepare("SELECT sampai FROM langganan WHERE user_id = ?").bind(userId).first();
  return l && l.sampai > sekarang() ? l.sampai : 0;
}

// Nomor Indonesia ke format wa.me (62...). Kosong bila tidak masuk akal.
export function nomorWa(hp) {
  let n = String(hp).replace(/\D/g, "");
  if (n.startsWith("0")) n = "62" + n.slice(1);
  else if (n.startsWith("8")) n = "62" + n;
  return /^62\d{8,13}$/.test(n) ? n : "";
}

const SEMBUR = ["#1f4fd1", "#0f8fb3", "#7a3fc4", "#b0468a", "#2f7d4f", "#a85a14"];
const avatar = (nama) => {
  const n = String(nama || "?");
  const warna = SEMBUR[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % SEMBUR.length];
  return `<span class="avatar" style="background:${warna}">${esc(n.replace(/^kamar\s+/i, "").slice(0, 2).toUpperCase())}</span>`;
};

export async function dasbor(req, env, url, u) {
  const bulanIni = hariIni().slice(0, 7);
  const periode = periodeSah(url.searchParams.get("periode")) ? url.searchParams.get("periode") : bulanIni;
  const { results } = await env.DB.prepare(
    `SELECT t.id, t.jumlah, t.jatuh_tempo, t.lunas_pada, k.nama, k.penyewa, k.hp FROM tagihan t JOIN kamar k ON k.id = t.kamar_id
     WHERE t.user_id = ? AND t.periode = ? ORDER BY (t.lunas_pada IS NOT NULL), t.jatuh_tempo, k.nama`
  ).bind(u.id, periode).all();
  const kamar = await env.DB.prepare("SELECT COUNT(*) AS n FROM kamar WHERE user_id = ?").bind(u.id).first();
  const telat = (t) => !t.lunas_pada && t.jatuh_tempo < hariIni();
  const jumlah = (f) => results.filter(f).reduce((a, t) => a + t.jumlah, 0);

  const daftar = results.map((t) => {
    const status = t.lunas_pada ? ["lunas", `Lunas ${tanggal(t.lunas_pada)}`] : telat(t) ? ["telat", "Telat"] : ["belum", "Belum bayar"];
    const wa = nomorWa(t.hp);
    const pesan = `Halo ${t.penyewa || ""}, pengingat sewa ${t.nama} untuk ${namaPeriode(periode)} sebesar ${rp(t.jumlah)}, jatuh tempo ${tanggal(t.jatuh_tempo)}. Terima kasih.`.replace("Halo ,", "Halo,");
    const ingat = !t.lunas_pada && wa
      ? `<a class="tombol garis" target="_blank" rel="noopener noreferrer" href="https://wa.me/${wa}?text=${encodeURIComponent(pesan)}">Ingatkan lewat WhatsApp</a>` : "";
    return `<div class="kartu baris ${status[0]}-k"><div class="orang">${avatar(t.nama)}<div><b>${esc(t.nama)}</b> <span class="lencana ${status[0]}">${status[1]}</span><br>
<span class="kecil">${esc(t.penyewa || "tanpa nama penyewa")} · jatuh tempo ${tanggal(t.jatuh_tempo)}</span><br><b>${rp(t.jumlah)}</b></div></div>
<div class="aksi">${ingat}<form class="sebaris" method="post" action="/tagihan/${t.id}/${t.lunas_pada ? "batal" : "lunas"}">
<button class="${t.lunas_pada ? "garis" : ""}">${t.lunas_pada ? "Batalkan lunas" : "Tandai lunas"}</button></form></div></div>`;
  }).join("");

  const kosong = results.length === 0 ? `<div class="kartu"><p>Belum ada tagihan untuk ${namaPeriode(periode)}.</p></div>` : "";

  const lunas = jumlah((t) => t.lunas_pada);
  const nunggak = jumlah(telat);
  const belum = jumlah((t) => !t.lunas_pada) - nunggak;
  const total = lunas + belum + nunggak;
  const awal = geser(periode, -5);
  const riwayat = await env.DB.prepare(
    `SELECT periode, SUM(CASE WHEN lunas_pada IS NOT NULL THEN jumlah ELSE 0 END) AS lunas, SUM(CASE WHEN lunas_pada IS NULL THEN jumlah ELSE 0 END) AS belum
     FROM tagihan WHERE user_id = ? AND periode BETWEEN ? AND ? GROUP BY periode`
  ).bind(u.id, awal, periode).all();
  const enam = Array.from({ length: 6 }, (_, i) => {
    const p = geser(awal, i);
    return riwayat.results.find((r) => r.periode === p) || { periode: p, lunas: 0, belum: 0 };
  });

  // Belum ada kamar: tampilkan langkah awal, bukan diagram kosong.
  if (kamar.n === 0) return halaman("Tagihan", `<div class="pahlawan"><h1>Selamat datang 👋</h1><p>Tiga langkah dan tagihan bulan ini siap.</p><a class="tombol" href="/kamar">Tambah kamar pertama</a></div>
<div class="kisi"><div class="kartu"><span class="ikon">🛏️</span><b>1. Isi kamar</b></div><div class="kartu"><span class="ikon">🧾</span><b>2. Buat tagihan</b></div><div class="kartu"><span class="ikon">💬</span><b>3. Ingatkan penyewa</b></div></div>`, { masuk: true });

  return halaman("Tagihan", `<div class="baris"><h1>Tagihan ${namaPeriode(periode)}</h1>
<div class="aksi"><a class="tombol garis" href="/app?periode=${geser(periode, -1)}">‹ Sebelumnya</a><a class="tombol garis" href="/app?periode=${geser(periode, 1)}">Berikutnya ›</a></div></div>
<div class="pahlawan">Sudah terkumpul<span class="besar">${rp(lunas)}</span>dari ${rp(total)}
<div class="maju"><i style="width:${total ? Math.round((lunas / total) * 100) : 0}%"></i></div>${results.filter((t) => t.lunas_pada).length} dari ${results.length} kamar sudah bayar</div>
<div class="kisi"><div class="kartu"><span class="ikon">🛏️</span>Kamar<span class="angka">${kamar.n}</span></div>
<div class="kartu"><span class="ikon">⏳</span>Belum dibayar<span class="angka">${rp(belum + nunggak)}</span></div>
<div class="kartu"><span class="ikon">⚠️</span>Telat<span class="angka">${results.filter(telat).length} kamar</span></div></div>
<div class="dua"><div class="kartu"><h2>Status bulan ini</h2>${donat({ lunas, belum, telat: nunggak })}</div>
<div class="kartu"><h2>6 bulan terakhir</h2>${batang(enam)}</div></div>
${kamar.n > results.length && periode <= geser(bulanIni, 1) ? `<form method="post" action="/tagihan/buat"><input type="hidden" name="periode" value="${periode}"><button>Buat tagihan ${namaPeriode(periode)}</button></form>` : ""}
${kosong}${daftar}`, { masuk: true });
}

export async function buatTagihan(req, env, url, u) {
  const { periode } = await formData(req);
  if (!periodeSah(periode) || periode > geser(hariIni().slice(0, 7), 1)) return new Response("periode tidak sah", { status: 400 });
  // Aman diulang: UNIQUE (kamar_id, periode) mencegah tagihan ganda.
  await env.DB.prepare(
    `INSERT OR IGNORE INTO tagihan (user_id, kamar_id, periode, jumlah, jatuh_tempo)
     SELECT user_id, id, ?1, sewa, ?1 || '-' || printf('%02d', tgl_tempo) FROM kamar WHERE user_id = ?2`
  ).bind(periode, u.id).run();
  return alih(`/app?periode=${periode}`);
}

export async function ubahLunas(req, env, url, u, id, lunas) {
  const t = await env.DB.prepare("SELECT periode FROM tagihan WHERE id = ? AND user_id = ?").bind(id, u.id).first();
  if (!t) return new Response("tidak ditemukan", { status: 404 });
  await env.DB.prepare("UPDATE tagihan SET lunas_pada = ? WHERE id = ? AND user_id = ?").bind(lunas ? hariIni() : null, id, u.id).run();
  return alih(`/app?periode=${t.periode}`);
}

const isian = (k = {}) => `<label>Nama kamar<input name="nama" maxlength="40" required value="${esc(k.nama)}" placeholder="Kamar 1"></label>
<label>Nama penyewa (boleh kosong)<input name="penyewa" maxlength="60" value="${esc(k.penyewa)}"></label>
<label>Nomor WhatsApp penyewa (boleh kosong)<input name="hp" inputmode="tel" maxlength="20" value="${esc(k.hp)}" placeholder="08..."></label>
<label>Sewa per bulan (rupiah)<input name="sewa" type="number" min="1000" max="100000000" step="1000" required value="${esc(k.sewa)}"></label>
<label>Jatuh tempo tiap tanggal (1–28)<input name="tgl_tempo" type="number" min="1" max="28" required value="${esc(k.tgl_tempo ?? 5)}"></label>`;

export async function halamanKamar(req, env, url, u) {
  const { results } = await env.DB.prepare("SELECT * FROM kamar WHERE user_id = ? ORDER BY nama").bind(u.id).all();
  const aktif = await langgananAktif(env, u.id);
  const penuh = !aktif && results.length >= GRATIS_KAMAR;
  const galat = { isi: "Isian tidak valid. Cek nominal sewa dan tanggal jatuh tempo.", batas: `Paket gratis maksimal ${GRATIS_KAMAR} kamar.` }[url.searchParams.get("galat")];
  const daftar = results.map((k) => `<details class="kartu"><summary><b>${esc(k.nama)}</b> · ${esc(k.penyewa || "kosong")} · ${rp(k.sewa)} · tgl ${k.tgl_tempo}</summary>
<form method="post" action="/kamar/${k.id}">${isian(k)}<button>Simpan</button></form>
<p class="kecil">Menghapus kamar juga menghapus riwayat tagihannya.</p>
<form method="post" action="/kamar/${k.id}/hapus"><button class="bahaya">Hapus kamar</button></form></details>`).join("");
  return halaman("Kamar", `<h1>Kamar (${results.length})</h1>${galat ? `<p class="galat">${galat}</p>` : ""}${daftar}
${penuh ? `<div class="kartu"><h2>Paket gratis penuh</h2><p>Berlangganan untuk menambah kamar tanpa batas.</p><a class="tombol" href="/akun">Lihat paket</a></div>`
    : `<div class="kartu"><h2>Tambah kamar</h2><form method="post" action="/kamar">${isian()}<button>Tambah</button></form></div>`}
<p class="kecil">Simpan data penyewa seperlunya dan beri tahu penyewa bahwa datanya dicatat di sini.</p>`, { masuk: true });
}

function bacaKamar(f) {
  const k = {
    nama: (f.nama || "").trim().slice(0, 40),
    penyewa: (f.penyewa || "").trim().slice(0, 60),
    hp: (f.hp || "").trim().slice(0, 20),
    sewa: Number(f.sewa),
    tgl_tempo: Number(f.tgl_tempo),
  };
  const sah = k.nama && Number.isInteger(k.sewa) && k.sewa >= 1000 && k.sewa <= 100_000_000 && Number.isInteger(k.tgl_tempo) && k.tgl_tempo >= 1 && k.tgl_tempo <= 28;
  return sah ? k : null;
}

export async function simpanKamar(req, env, url, u, id) {
  const k = bacaKamar(await formData(req));
  if (!k) return alih("/kamar?galat=isi");
  if (id) {
    await env.DB.prepare("UPDATE kamar SET nama = ?, penyewa = ?, hp = ?, sewa = ?, tgl_tempo = ? WHERE id = ? AND user_id = ?")
      .bind(k.nama, k.penyewa, k.hp, k.sewa, k.tgl_tempo, id, u.id).run();
  } else {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM kamar WHERE user_id = ?").bind(u.id).first();
    if (n.n >= GRATIS_KAMAR && !(await langgananAktif(env, u.id))) return alih("/kamar?galat=batas");
    await env.DB.prepare("INSERT INTO kamar (user_id, nama, penyewa, hp, sewa, tgl_tempo, dibuat) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(u.id, k.nama, k.penyewa, k.hp, k.sewa, k.tgl_tempo, sekarang()).run();
  }
  return alih("/kamar");
}

export async function hapusKamar(req, env, url, u, id) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM tagihan WHERE kamar_id = ? AND user_id = ?").bind(id, u.id),
    env.DB.prepare("DELETE FROM kamar WHERE id = ? AND user_id = ?").bind(id, u.id),
  ]);
  return alih("/kamar");
}
