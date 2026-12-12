// Catatan narik, ringkasan bersih, riwayat, pengaturan, dan ekspor.
import { halaman, esc, rp } from "./ui.js";
import { alih, formData, sekarang } from "./akun.js";
import { donat, batang, WARNA, ringkas } from "./grafik.js";

export const APLIKASI = ["Gojek", "Grab", "Maxim", "inDrive", "ShopeeFood", "Lainnya"];

// Tanggal hari ini dalam WIB, format YYYY-MM-DD.
export const hariIni = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const BLN3 = BULAN.map((b) => b.slice(0, 3));
const namaBulan = (p) => `${BULAN[Number(p.slice(5)) - 1]} ${p.slice(0, 4)}`;
const tgl = (d) => `${Number(d.slice(8))} ${BULAN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const geser = (p, n) => new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5)) - 1 + n, 1)).toISOString().slice(0, 7);
const bulanSah = (p) => /^\d{4}-(0[1-9]|1[0-2])$/.test(p || "");
const hariDalam = (p) => new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5)), 0)).getUTCDate();

export async function langgananAktif(env, userId) {
  const l = await env.DB.prepare("SELECT sampai FROM langganan WHERE user_id = ?").bind(userId).first();
  return l && l.sampai > sekarang() ? l.sampai : 0;
}

const pengaturan = async (env, userId) =>
  (await env.DB.prepare("SELECT target, cadangan FROM pengaturan WHERE user_id = ?").bind(userId).first()) || { target: 0, cadangan: 0 };

const sebelumCadangan = (c) => c.kotor - c.potongan - c.bensin - c.makan - c.lain;

function hitung(baris, cadangan) {
  const h = { kotor: 0, potongan: 0, bensin: 0, makan: 0, lain: 0, order: 0, jam: 0, km: 0 };
  const hari = new Set();
  for (const c of baris) {
    h.kotor += c.kotor; h.potongan += c.potongan; h.bensin += c.bensin; h.makan += c.makan; h.lain += c.lain;
    h.order += c.jumlah_order; h.jam += c.jam; h.km += c.km;
    hari.add(c.tanggal);
  }
  h.hari = hari.size;
  h.operasional = h.bensin + h.makan + h.lain;
  h.cadangan = h.hari * cadangan;
  h.bersih = h.kotor - h.potongan - h.operasional - h.cadangan;
  return h;
}

const bulanDari = (url) => (bulanSah(url.searchParams.get("bulan")) ? url.searchParams.get("bulan") : hariIni().slice(0, 7));
const rentang = (b) => [`${b}-01`, `${b}-31`];
const bagi = (a, b) => (b > 0 ? Math.round(a / b) : 0);

const navBulan = (ke, b) => `<div class="aksi"><a class="tombol garis" href="${ke}?bulan=${geser(b, -1)}">‹ Sebelumnya</a><a class="tombol garis" href="${ke}?bulan=${geser(b, 1)}">Berikutnya ›</a></div>`;

export async function ringkasan(req, env, url, u) {
  const bulan = bulanDari(url);
  const [dari, sampai] = rentang(bulan);
  const set = await pengaturan(env, u.id);
  const { results } = await env.DB.prepare("SELECT * FROM catatan WHERE user_id = ? AND tanggal BETWEEN ? AND ?").bind(u.id, dari, sampai).all();
  if (results.length === 0 && bulan === hariIni().slice(0, 7)) {
    const ada = await env.DB.prepare("SELECT 1 FROM catatan WHERE user_id = ? LIMIT 1").bind(u.id).first();
    if (!ada) return halaman("Ringkasan", `<div class="pahlawan"><h1>Selamat datang 👋</h1><p>Catat narik hari ini, dan aplikasi menghitung uang yang benar-benar masuk kantong.</p><a class="tombol" href="/catat">Catat narik pertama</a></div>
<div class="kisi"><div class="kartu"><span class="ikon">✍️</span><b>1. Catat kotor dan potongan</b></div><div class="kartu"><span class="ikon">⛽</span><b>2. Isi bensin dan makan</b></div><div class="kartu"><span class="ikon">💰</span><b>3. Lihat bersihnya</b></div></div>`, { masuk: true });
  }
  const h = hitung(results, set.cadangan);

  const per = {};
  for (const c of results) {
    const a = (per[c.aplikasi] ||= { order: 0, bersih: 0 });
    a.order += c.jumlah_order; a.bersih += sebelumCadangan(c);
  }
  const baris = Object.entries(per).sort((x, y) => y[1].bersih - x[1].bersih).map(([n, a]) => `<tr><td>${esc(n)}</td><td>${a.order}</td><td>${rp(a.bersih)}</td><td>${a.order ? rp(bagi(a.bersih, a.order)) : "–"}</td></tr>`).join("");

  const harian = Array.from({ length: hariDalam(bulan) }, (_, i) => {
    const d = `${bulan}-${String(i + 1).padStart(2, "0")}`;
    const hr = results.filter((c) => c.tanggal === d);
    const nilai = hr.length ? hitung(hr, set.cadangan).bersih : 0;
    return { label: (i + 1) % 5 === 1 ? String(i + 1) : "", nilai, judul: `${tgl(d)} · bersih ${rp(nilai)}` };
  });

  const pro = await langgananAktif(env, u.id);
  let enam = "";
  if (pro) {
    const awal = geser(bulan, -5);
    const r = await env.DB.prepare(
      `SELECT substr(tanggal, 1, 7) AS p, SUM(kotor - potongan - bensin - makan - lain) AS s, COUNT(DISTINCT tanggal) AS hari
       FROM catatan WHERE user_id = ? AND tanggal BETWEEN ? AND ? GROUP BY p`
    ).bind(u.id, `${awal}-01`, `${bulan}-31`).all();
    const data = Array.from({ length: 6 }, (_, i) => {
      const p = geser(awal, i), x = r.results.find((q) => q.p === p);
      const nilai = x ? x.s - x.hari * set.cadangan : 0;
      return { label: BLN3[Number(p.slice(5)) - 1], nilai, judul: `${namaBulan(p)} · bersih ${rp(nilai)}`, href: `/app?bulan=${p}` };
    });
    enam = `<div class="kartu"><h2>6 bulan terakhir</h2>${batang(data)}</div>`;
  } else {
    enam = `<div class="kartu"><h2>6 bulan terakhir</h2><p class="kecil">Grafik 6 bulan dan ekspor CSV ada di paket Pro.</p><a class="tombol garis" href="/akun">Lihat paket</a></div>`;
  }

  const rugi = h.bersih < 0;
  const bagian = [
    { k: "bersih", nama: "Bersih untuk kantong", v: Math.max(h.bersih, 0) },
    { k: "potongan", nama: "Potongan aplikasi", v: h.potongan },
    { k: "operasional", nama: "Bensin, makan, lain-lain", v: h.operasional },
    { k: "cadangan", nama: "Cadangan servis", v: h.cadangan },
  ];
  const persen = h.kotor ? Math.round((Math.max(h.bersih, 0) / h.kotor) * 100) : 0;
  const maju = set.target > 0 ? Math.min(100, Math.max(0, Math.round((h.bersih / set.target) * 100))) : 0;

  return halaman("Ringkasan", `<div class="baris"><h1>${namaBulan(bulan)}</h1>${navBulan("/app", bulan)}</div>
<div class="pahlawan">Bersih setelah semua biaya<span class="besar">${rp(h.bersih)}</span>dari pendapatan kotor ${rp(h.kotor)}
${set.target > 0 ? `<div class="maju"><i style="width:${maju}%"></i></div>${maju}% dari target ${rp(set.target)}` : `<p class="kecil" style="color:#fff">Isi target bulanan di menu Akun untuk melihat progres.</p>`}</div>
${rugi ? `<p class="catatan">Pengeluaran bulan ini lebih besar dari pendapatan. Cek potongan aplikasi dan biaya bensin.</p>` : ""}
<div class="kisi"><div class="kartu"><span class="ikon">📅</span>Hari narik<span class="angka">${h.hari}</span></div>
<div class="kartu"><span class="ikon">💵</span>Bersih per hari<span class="angka">${h.hari ? rp(bagi(h.bersih, h.hari)) : "–"}</span></div>
<div class="kartu"><span class="ikon">⏱️</span>Bersih per jam<span class="angka">${h.jam > 0 ? rp(Math.round(h.bersih / h.jam)) : "–"}</span></div></div>
<div class="dua"><div class="kartu"><h2>Uang kotor pergi ke mana</h2>${donat(bagian, `${persen}%`, "jadi bersih")}</div>
<div class="kartu"><h2>Bersih per hari</h2>${batang(harian)}</div></div>
${enam}
<div class="kartu"><h2>Per aplikasi</h2>${baris ? `<table><tr><th>Aplikasi</th><th>Order</th><th>Bersih</th><th>Per order</th></tr>${baris}</table><p class="kecil">Bersih per aplikasi belum dikurangi cadangan servis.</p>` : `<p class="kecil">Belum ada catatan bulan ini.</p>`}</div>`, { masuk: true });
}

const isian = (c = {}) => {
  const f = (nama, label, v, ekstra = "") => `<label>${label}<input name="${nama}" type="number" inputmode="decimal" min="0" ${ekstra} value="${esc(v ?? "")}" ${nama === "kotor" ? "required" : ""}></label>`;
  return `<div class="grid2"><label>Tanggal<input name="tanggal" type="date" required max="${hariIni()}" value="${esc(c.tanggal ?? hariIni())}"></label>
<label>Aplikasi<select name="aplikasi">${APLIKASI.map((a) => `<option${a === c.aplikasi ? " selected" : ""}>${a}</option>`).join("")}</select></label>
${f("jumlah_order", "Jumlah order", c.jumlah_order, 'max="500" step="1"')}${f("jam", "Jam narik", c.jam, 'max="24" step="0.5"')}
${f("km", "Jarak (km)", c.km, 'max="1000" step="0.1"')}${f("kotor", "Pendapatan kotor (Rp)", c.kotor, 'max="10000000" step="500"')}
${f("potongan", "Potongan aplikasi (Rp)", c.potongan, 'max="10000000" step="500"')}${f("bensin", "Bensin (Rp)", c.bensin, 'max="10000000" step="500"')}
${f("makan", "Makan dan minum (Rp)", c.makan, 'max="10000000" step="500"')}${f("lain", "Lain-lain: parkir, tol, pulsa (Rp)", c.lain, 'max="10000000" step="500"')}</div>`;
};

function bacaCatatan(f) {
  const n = (v, maks, desimal = false) => {
    const x = v === "" || v === undefined ? 0 : Number(v);
    return Number.isFinite(x) && x >= 0 && x <= maks && (desimal || Number.isInteger(x)) ? x : NaN;
  };
  const c = {
    tanggal: f.tanggal || "", aplikasi: f.aplikasi || "",
    jumlah_order: n(f.jumlah_order, 500), jam: n(f.jam, 24, true), km: n(f.km, 1000, true),
    kotor: n(f.kotor, 1e7), potongan: n(f.potongan, 1e7), bensin: n(f.bensin, 1e7), makan: n(f.makan, 1e7), lain: n(f.lain, 1e7),
  };
  const tglSah = /^\d{4}-\d{2}-\d{2}$/.test(c.tanggal) && !Number.isNaN(Date.parse(c.tanggal)) && new Date(c.tanggal).toISOString().slice(0, 10) === c.tanggal && c.tanggal <= hariIni();
  const angkaSah = ["jumlah_order", "jam", "km", "kotor", "potongan", "bensin", "makan", "lain"].every((k) => !Number.isNaN(c[k]));
  return tglSah && APLIKASI.includes(c.aplikasi) && angkaSah ? c : null;
}

export async function halamanCatat(req, env, url, u) {
  const galat = url.searchParams.get("galat") ? `<p class="galat">Isian tidak valid. Cek tanggal dan angka.</p>` : "";
  return halaman("Catat", `<h1>Catat narik</h1>${galat}<div class="kartu"><form method="post" action="/catat">${isian()}
<p class="kecil">Isi yang kamu tahu saja; yang kosong dianggap nol. Potongan aplikasi bisa dilihat di rincian pendapatan aplikasinya.</p><button>Simpan</button></form></div>`, { masuk: true });
}

const simpan = async (env, u, c, id) => {
  if (id) {
    await env.DB.prepare("UPDATE catatan SET tanggal=?, aplikasi=?, jumlah_order=?, jam=?, km=?, kotor=?, potongan=?, bensin=?, makan=?, lain=? WHERE id=? AND user_id=?")
      .bind(c.tanggal, c.aplikasi, c.jumlah_order, c.jam, c.km, c.kotor, c.potongan, c.bensin, c.makan, c.lain, id, u.id).run();
  } else {
    await env.DB.prepare("INSERT INTO catatan (user_id, tanggal, aplikasi, jumlah_order, jam, km, kotor, potongan, bensin, makan, lain, dibuat) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)")
      .bind(u.id, c.tanggal, c.aplikasi, c.jumlah_order, c.jam, c.km, c.kotor, c.potongan, c.bensin, c.makan, c.lain, sekarang()).run();
  }
};

export async function simpanCatat(req, env, url, u) {
  const c = bacaCatatan(await formData(req));
  if (!c) return alih("/catat?galat=1");
  await simpan(env, u, c);
  return alih(`/riwayat?bulan=${c.tanggal.slice(0, 7)}`);
}

export async function ubahCatatan(req, env, url, u, id) {
  const c = bacaCatatan(await formData(req));
  const ada = await env.DB.prepare("SELECT 1 FROM catatan WHERE id = ? AND user_id = ?").bind(id, u.id).first();
  if (!ada) return new Response("tidak ditemukan", { status: 404 });
  if (!c) return alih("/riwayat?galat=1");
  await simpan(env, u, c, id);
  return alih(`/riwayat?bulan=${c.tanggal.slice(0, 7)}`);
}

export async function hapusCatatan(req, env, url, u, id) {
  const c = await env.DB.prepare("SELECT tanggal FROM catatan WHERE id = ? AND user_id = ?").bind(id, u.id).first();
  await env.DB.prepare("DELETE FROM catatan WHERE id = ? AND user_id = ?").bind(id, u.id).run();
  return alih(c ? `/riwayat?bulan=${c.tanggal.slice(0, 7)}` : "/riwayat");
}

export async function riwayat(req, env, url, u) {
  const bulan = bulanDari(url);
  const [dari, sampai] = rentang(bulan);
  const { results } = await env.DB.prepare("SELECT * FROM catatan WHERE user_id = ? AND tanggal BETWEEN ? AND ? ORDER BY tanggal DESC, id DESC").bind(u.id, dari, sampai).all();
  const galat = url.searchParams.get("galat") ? `<p class="galat">Isian tidak valid. Perubahan tidak disimpan.</p>` : "";
  const daftar = results.map((c) => `<details class="kartu"><summary><b>${tgl(c.tanggal)}</b> · ${esc(c.aplikasi)} · bersih ${rp(sebelumCadangan(c))}</summary>
<p class="kecil">${c.jumlah_order} order · ${c.jam} jam · ${c.km} km · kotor ${rp(c.kotor)} · potongan ${rp(c.potongan)}</p>
<form method="post" action="/catatan/${c.id}">${isian(c)}<button>Simpan perubahan</button></form>
<form method="post" action="/catatan/${c.id}/hapus"><button class="bahaya">Hapus catatan</button></form></details>`).join("");
  return halaman("Riwayat", `<div class="baris"><h1>Riwayat ${namaBulan(bulan)}</h1>${navBulan("/riwayat", bulan)}</div>${galat}
${daftar || `<div class="kartu"><p>Belum ada catatan bulan ini.</p><a class="tombol" href="/catat">Catat narik</a></div>`}`, { masuk: true });
}

export async function simpanPengaturan(req, env, url, u) {
  const f = await formData(req);
  const n = (v, maks) => { const x = v === "" ? 0 : Number(v); return Number.isInteger(x) && x >= 0 && x <= maks ? x : null; };
  const target = n(f.target, 1e8), cadangan = n(f.cadangan, 1e6);
  if (target === null || cadangan === null) return alih("/akun?galat=isi");
  await env.DB.prepare("INSERT INTO pengaturan (user_id, target, cadangan) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET target = excluded.target, cadangan = excluded.cadangan").bind(u.id, target, cadangan).run();
  return alih("/akun?tersimpan=1");
}

export async function ekspor(req, env, url, u) {
  if (!(await langgananAktif(env, u.id))) return alih("/akun");
  const bulan = bulanDari(url);
  const [dari, sampai] = rentang(bulan);
  const { results } = await env.DB.prepare("SELECT * FROM catatan WHERE user_id = ? AND tanggal BETWEEN ? AND ? ORDER BY tanggal, id").bind(u.id, dari, sampai).all();
  const csv = ["tanggal,aplikasi,order,jam,km,kotor,potongan,bensin,makan,lain,bersih_sebelum_cadangan",
    ...results.map((c) => [c.tanggal, c.aplikasi, c.jumlah_order, c.jam, c.km, c.kotor, c.potongan, c.bensin, c.makan, c.lain, sebelumCadangan(c)].join(","))].join("\n");
  return new Response(csv + "\n", { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="ojolbersih-${bulan}.csv"`, "cache-control": "no-store" } });
}

export { pengaturan, WARNA, ringkas };
