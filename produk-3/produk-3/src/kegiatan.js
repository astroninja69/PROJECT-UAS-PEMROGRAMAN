// Kegiatan, pos anggaran, transaksi kas, dasbor, draf LPJ, ekspor CSV.
import { halaman, esc, rp, tgl, hariIni } from "./ui.js";
import { alih, formData, sekarang } from "./akun.js";

export const GRATIS_KEGIATAN = 1;
export const GRATIS_TRANSAKSI = 30;
const MAKS_RUPIAH = 1_000_000_000;
const POS_BAWAAN = ["Konsumsi", "Perlengkapan", "Publikasi dan dokumentasi", "Transportasi", "Lain-lain"];

export async function langgananAktif(db, userId) {
  const l = await db.satu("SELECT sampai FROM langganan WHERE user_id = ?", userId);
  return l && l.sampai > sekarang() ? l.sampai : 0;
}

const potong = (s, n) => String(s ?? "").trim().slice(0, n);
const tanggalSah = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
const bilangan = (s) => {
  const t = String(s ?? "").replace(/[.\s]/g, "").replace(/^Rp/i, "");
  return /^\d{1,10}$/.test(t) ? Number(t) : NaN;
};
const tautanSah = (s) => s === "" || (s.length <= 500 && /^https?:\/\/[^\s<>"']+$/i.test(s));
const tidakAda = () => halaman("Tidak ditemukan", "<h1>Tidak ditemukan</h1><p><a href=\"/app\">Kembali</a></p>", { status: 404, masuk: true });

const ambilKegiatan = (c, id) => c.db.satu("SELECT * FROM kegiatan WHERE id = ? AND user_id = ?", id, c.u.id);

async function hitung(db, kegiatanId) {
  const total = await db.q("SELECT jenis, SUM(jumlah)::float8 AS n FROM transaksi WHERE kegiatan_id = ? GROUP BY jenis", kegiatanId);
  const masuk = total.find((t) => t.jenis === "masuk")?.n ?? 0;
  const keluar = total.find((t) => t.jenis === "keluar")?.n ?? 0;
  const pos = await db.q(
    `SELECT p.id, p.nama, p.anggaran, COALESCE(SUM(t.jumlah), 0)::float8 AS realisasi
     FROM pos p LEFT JOIN transaksi t ON t.pos_id = p.id AND t.jenis = 'keluar'
     WHERE p.kegiatan_id = ? GROUP BY p.id ORDER BY p.id`, kegiatanId);
  const tanpaPos = (await db.satu("SELECT COALESCE(SUM(jumlah), 0)::float8 AS n FROM transaksi WHERE kegiatan_id = ? AND jenis = 'keluar' AND pos_id IS NULL", kegiatanId)).n;
  const tanpaBukti = (await db.satu("SELECT COUNT(*)::int AS n FROM transaksi WHERE kegiatan_id = ? AND jenis = 'keluar' AND ada_bukti = FALSE", kegiatanId)).n;
  const anggaran = pos.reduce((a, p) => a + p.anggaran, 0);
  return { masuk, keluar, saldo: masuk - keluar, pos, tanpaPos, tanpaBukti, anggaran };
}

// ---------- daftar kegiatan ----------
export async function daftarKegiatan(c) {
  const [daftar, aktif, jml] = await Promise.all([
    c.db.q(`SELECT k.id, k.nama, k.mulai, k.organisasi,
              COALESCE(SUM(t.jumlah) FILTER (WHERE t.jenis = 'masuk'), 0)::float8 AS masuk,
              COALESCE(SUM(t.jumlah) FILTER (WHERE t.jenis = 'keluar'), 0)::float8 AS keluar
            FROM kegiatan k LEFT JOIN transaksi t ON t.kegiatan_id = k.id
            WHERE k.user_id = ? GROUP BY k.id ORDER BY k.dibuat DESC`, c.u.id),
    langgananAktif(c.db, c.u.id),
    c.db.satu("SELECT COUNT(*)::int AS n FROM kegiatan WHERE user_id = ?", c.u.id),
  ]);
  const penuh = !aktif && jml.n >= GRATIS_KEGIATAN;
  const galat = { batas: `Paket gratis hanya untuk ${GRATIS_KEGIATAN} kegiatan. Berlangganan di menu Akun untuk kegiatan tanpa batas.`, nama: "Nama kegiatan wajib diisi." }[c.url.searchParams.get("galat")];
  const kartu = daftar.map((k) => `<a class="kartu" style="display:block;text-decoration:none;color:inherit" href="/kegiatan/${k.id}"><div class="baris"><div><b>${esc(k.nama)}</b>
<div class="kecil">${esc(k.organisasi)}${k.organisasi && tgl(k.mulai) ? " · " : ""}${esc(tgl(k.mulai))}</div></div>
<div style="text-align:right"><span class="angka ${k.masuk - k.keluar < 0 ? "merah" : "hijau"}">${rp(k.masuk - k.keluar)}</span><span class="kecil">saldo</span></div></div></a>`).join("");
  return halaman("Kegiatan", `<h1>Kegiatan</h1>${galat ? `<p class="galat">${esc(galat)}</p>` : ""}${kartu || `<div class="kartu"><p>Belum ada kegiatan. Buat yang pertama di bawah, lalu catat pemasukan dan pengeluaran panitia.</p></div>`}
${penuh ? `<div class="kartu"><p class="catatan">Paket gratis hanya untuk ${GRATIS_KEGIATAN} kegiatan. <a href="/akun">Berlangganan</a> untuk kegiatan tanpa batas.</p></div>` : `<div class="kartu"><h2>Kegiatan baru</h2>
<form method="post" action="/kegiatan"><label>Nama kegiatan<input name="nama" required maxlength="120" placeholder="Seminar Nasional 2027"></label>
<label>Organisasi atau himpunan<input name="organisasi" maxlength="120"></label>
<div class="dua"><label>Tanggal mulai<input name="mulai" type="date"></label><label>Tanggal selesai<input name="selesai" type="date"></label></div>
<button>Buat kegiatan</button><p class="kecil">Dibuat dengan ${POS_BAWAAN.length} pos anggaran bawaan (${POS_BAWAAN.join(", ")}) yang bisa diubah atau dihapus.</p></form></div>`}`, { masuk: true, aktif: "Kegiatan" });
}

export async function tambahKegiatan(c) {
  const f = await formData(c.req);
  const nama = potong(f.nama, 120);
  if (!nama) return alih("/app?galat=nama");
  const mulai = tanggalSah(f.mulai) ? f.mulai : "", selesai = tanggalSah(f.selesai) ? f.selesai : "";
  const id = await c.db.tx(async (t) => {
    if (!(await langgananAktif(t, c.u.id))) {
      const n = (await t.satu("SELECT COUNT(*)::int AS n FROM kegiatan WHERE user_id = ?", c.u.id)).n;
      if (n >= GRATIS_KEGIATAN) return 0;
    }
    const k = await t.satu("INSERT INTO kegiatan (user_id, nama, organisasi, mulai, selesai, dibuat) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
      c.u.id, nama, potong(f.organisasi, 120), mulai, selesai, sekarang());
    for (const p of POS_BAWAAN) await t.ex("INSERT INTO pos (kegiatan_id, user_id, nama, anggaran) VALUES (?, ?, ?, 0)", k.id, c.u.id, p);
    return k.id;
  });
  return alih(id ? `/kegiatan/${id}` : "/app?galat=batas");
}

// ---------- dasbor ----------
const PESAN = {
  jumlah: "Jumlah harus angka bulat lebih dari 0 (maksimal Rp1.000.000.000).",
  tanggal: "Tanggal tidak valid.", uraian: "Uraian wajib diisi.", tautan: "Tautan bukti harus diawali http:// atau https://.",
  batas: `Paket gratis dibatasi ${GRATIS_TRANSAKSI} transaksi. Berlangganan di menu Akun untuk tanpa batas.`, pos: "Nama pos wajib diisi.",
};

export async function dasbor(c, id) {
  const k = await ambilKegiatan(c, id);
  if (!k) return tidakAda();
  const [h, aktif] = await Promise.all([hitung(c.db, id), langgananAktif(c.db, c.u.id)]);
  const filter = ["masuk", "keluar"].includes(c.url.searchParams.get("jenis")) ? c.url.searchParams.get("jenis") : "";
  const trx = await c.db.q(
    `SELECT t.id, t.tanggal, t.jenis, t.uraian, t.jumlah, t.no_bukti, t.tautan_bukti, t.ada_bukti, p.nama AS pos
     FROM transaksi t LEFT JOIN pos p ON p.id = t.pos_id
     WHERE t.kegiatan_id = ? AND (? = '' OR t.jenis = ?) ORDER BY t.tanggal DESC, t.id DESC LIMIT 300`, id, filter, filter);
  const galat = PESAN[c.url.searchParams.get("galat")];
  const peringatan = [];
  if (h.tanpaBukti) peringatan.push(`${h.tanpaBukti} pengeluaran belum ditandai punya bukti/nota. Lengkapi sebelum LPJ.`);
  for (const p of h.pos) if (p.anggaran > 0 && p.realisasi > p.anggaran) peringatan.push(`Pos ${esc(p.nama)} melebihi anggaran ${rp(p.realisasi - p.anggaran)}.`);
  if (h.tanpaPos) peringatan.push(`Pengeluaran ${rp(h.tanpaPos)} belum dimasukkan ke pos.`);
  const opsiPos = h.pos.map((p) => `<option value="${p.id}">${esc(p.nama)}</option>`).join("");
  const barPos = h.pos.map((p) => {
    const persen = p.anggaran > 0 ? Math.min(100, Math.round((p.realisasi / p.anggaran) * 100)) : (p.realisasi > 0 ? 100 : 0);
    return `<div><div class="baris"><span>${esc(p.nama)}</span><span class="kecil">${rp(p.realisasi)} dari ${p.anggaran ? rp(p.anggaran) : "anggaran belum diisi"}</span></div>
<div class="bar"><i class="${p.anggaran > 0 && p.realisasi > p.anggaran ? "lewat" : ""}" style="width:${persen}%"></i></div></div>`;
  }).join("") || `<p class="kecil">Belum ada pos anggaran.</p>`;
  const baris = trx.map((t) => `<div class="trx"><div><b>${esc(t.uraian)}</b><span class="kecil">${esc(tgl(t.tanggal))}${t.pos ? " · " + esc(t.pos) : ""}${t.no_bukti ? " · bukti " + esc(t.no_bukti) : ""}
${t.tautan_bukti ? ` · <a href="${esc(t.tautan_bukti)}" target="_blank" rel="noopener noreferrer">lihat bukti</a>` : ""}</span>
${t.jenis === "keluar" && !t.ada_bukti ? `<span class="lencana tanpa">bukti belum ada</span>` : ""}</div>
<div style="text-align:right"><span class="lencana ${t.jenis}">${t.jenis === "masuk" ? "+" : "−"}${rp(t.jumlah)}</span><br><a class="kecil" href="/transaksi/${t.id}">ubah</a></div></div>`).join("");
  const formPos = h.pos.map((p) => `<form class="posform" method="post" action="/pos/${p.id}"><label>Pos<input name="nama" value="${esc(p.nama)}" required maxlength="80"></label>
<label>Anggaran (Rp)<input name="anggaran" inputmode="numeric" value="${p.anggaran}"></label><button class="kecilbtn garis">Simpan</button>
<button class="kecilbtn bahaya" formaction="/pos/${p.id}/hapus">Hapus</button></form>`).join("");
  return halaman(k.nama, `<div class="kartu"><div class="baris"><div><h1 style="margin:0">${esc(k.nama)}</h1><span class="kecil">${esc(k.organisasi)}${k.organisasi && tgl(k.mulai) ? " · " : ""}${esc(tgl(k.mulai))}${tgl(k.selesai) && k.selesai !== k.mulai ? " – " + esc(tgl(k.selesai)) : ""}</span></div>
<div class="aksi"><a class="tombol" href="/kegiatan/${id}/lpj">Draf LPJ</a><a class="tombol garis" href="/kegiatan/${id}/pengaturan">Pengaturan</a>${aktif ? `<a class="tombol garis" href="/kegiatan/${id}/ekspor.csv">CSV</a>` : ""}</div></div></div>
${galat ? `<p class="galat">${esc(galat)}</p>` : ""}
<div class="tiga"><div class="kartu"><span class="kecil">Pemasukan</span><span class="angka hijau">${rp(h.masuk)}</span></div><div class="kartu"><span class="kecil">Pengeluaran</span><span class="angka merah">${rp(h.keluar)}</span></div>
<div class="kartu"><span class="kecil">Saldo kas</span><span class="angka ${h.saldo < 0 ? "merah" : ""}">${rp(h.saldo)}</span></div></div>
${peringatan.length ? `<div class="catatan">${peringatan.map((p) => `<div>⚠️ ${p}</div>`).join("")}</div>` : ""}
<div class="kartu"><h2>Realisasi per pos</h2>${barPos}${h.anggaran ? `<p class="kecil">Total anggaran ${rp(h.anggaran)}; sisa ${rp(h.anggaran - h.keluar)}.</p>` : ""}</div>
<div class="kartu"><h2>Catat transaksi</h2><form method="post" action="/kegiatan/${id}/transaksi">
<div class="dua"><label>Tanggal<input name="tanggal" type="date" value="${hariIni()}" required></label><label>Jenis<select name="jenis"><option value="keluar">Pengeluaran</option><option value="masuk">Pemasukan</option></select></label></div>
<label>Uraian<input name="uraian" required maxlength="200" placeholder="Beli konsumsi rapat"></label>
<div class="dua"><label>Jumlah (Rp)<input name="jumlah" inputmode="numeric" required placeholder="150000"></label><label>Pos anggaran (pengeluaran)<select name="pos_id"><option value="">Tanpa pos</option>${opsiPos}</select></label></div>
<div class="dua"><label>Nomor nota/bukti<input name="no_bukti" maxlength="60"></label><label>Tautan foto bukti (opsional)<input name="tautan_bukti" maxlength="500" placeholder="https://drive.google.com/..."></label></div>
<label class="cek"><input type="checkbox" name="ada_bukti" value="1">Bukti/nota fisik atau foto sudah ada</label><button>Simpan transaksi</button></form></div>
<div class="kartu"><div class="baris"><h2>Transaksi</h2><span class="kecil"><a href="/kegiatan/${id}">semua</a> · <a href="/kegiatan/${id}?jenis=masuk">pemasukan</a> · <a href="/kegiatan/${id}?jenis=keluar">pengeluaran</a></span></div>${baris || `<p class="kecil">Belum ada transaksi.</p>`}</div>
<div class="kartu"><h2>Pos anggaran</h2>${formPos}<form class="posform" method="post" action="/kegiatan/${id}/pos"><label>Pos baru<input name="nama" required maxlength="80"></label><label>Anggaran (Rp)<input name="anggaran" inputmode="numeric" value="0"></label><button class="kecilbtn">Tambah</button></form></div>`,
  { masuk: true, aktif: "Kegiatan" });
}

// ---------- pengaturan kegiatan ----------
export async function pengaturan(c, id) {
  const k = await ambilKegiatan(c, id);
  if (!k) return tidakAda();
  const v = (n) => esc(k[n]);
  return halaman("Pengaturan", `<h1>Pengaturan kegiatan</h1><div class="kartu"><form method="post" action="/kegiatan/${id}/pengaturan">
<label>Nama kegiatan<input name="nama" value="${v("nama")}" required maxlength="120"></label><label>Organisasi<input name="organisasi" value="${v("organisasi")}" maxlength="120"></label>
<label>Tempat<input name="tempat" value="${v("tempat")}" maxlength="120"></label>
<div class="dua"><label>Mulai<input name="mulai" type="date" value="${v("mulai")}"></label><label>Selesai<input name="selesai" type="date" value="${v("selesai")}"></label></div>
<div class="dua"><label>Nama ketua pelaksana<input name="ketua" value="${v("ketua")}" maxlength="100"></label><label>Nama bendahara<input name="bendahara" value="${v("bendahara")}" maxlength="100"></label></div>
<label>Latar belakang (untuk draf LPJ)<textarea name="latar" maxlength="3000">${v("latar")}</textarea></label>
<label>Tujuan kegiatan (untuk draf LPJ)<textarea name="tujuan" maxlength="3000">${v("tujuan")}</textarea></label>
<div class="aksi"><button>Simpan</button><a class="tombol garis" href="/kegiatan/${id}">Batal</a></div></form></div>
<div class="kartu"><h2>Hapus kegiatan</h2><p class="kecil">Semua pos dan transaksi kegiatan ini dihapus permanen.</p>
<form method="post" action="/kegiatan/${id}/hapus"><label class="cek"><input type="checkbox" name="yakin" value="1" required>Saya yakin menghapus kegiatan ini</label><button class="bahaya">Hapus kegiatan</button></form></div>`, { masuk: true, aktif: "Kegiatan" });
}

export async function simpanPengaturan(c, id) {
  const k = await ambilKegiatan(c, id);
  if (!k) return tidakAda();
  const f = await formData(c.req);
  const nama = potong(f.nama, 120);
  if (!nama) return alih(`/kegiatan/${id}/pengaturan`);
  await c.db.ex(`UPDATE kegiatan SET nama = ?, organisasi = ?, tempat = ?, mulai = ?, selesai = ?, ketua = ?, bendahara = ?, latar = ?, tujuan = ? WHERE id = ? AND user_id = ?`,
    nama, potong(f.organisasi, 120), potong(f.tempat, 120), tanggalSah(f.mulai) ? f.mulai : "", tanggalSah(f.selesai) ? f.selesai : "",
    potong(f.ketua, 100), potong(f.bendahara, 100), potong(f.latar, 3000), potong(f.tujuan, 3000), id, c.u.id);
  return alih(`/kegiatan/${id}`);
}

export async function hapusKegiatan(c, id) {
  const f = await formData(c.req);
  if (f.yakin === "1") await c.db.ex("DELETE FROM kegiatan WHERE id = ? AND user_id = ?", id, c.u.id);
  return alih("/app");
}

// ---------- pos ----------
export async function tambahPos(c, id) {
  if (!(await ambilKegiatan(c, id))) return tidakAda();
  const f = await formData(c.req);
  const nama = potong(f.nama, 80), a = f.anggaran === "" ? 0 : bilangan(f.anggaran);
  if (!nama) return alih(`/kegiatan/${id}?galat=pos`);
  if (!(a >= 0 && a <= MAKS_RUPIAH)) return alih(`/kegiatan/${id}?galat=jumlah`);
  await c.db.ex("INSERT INTO pos (kegiatan_id, user_id, nama, anggaran) VALUES (?, ?, ?, ?)", id, c.u.id, nama, a);
  return alih(`/kegiatan/${id}`);
}

export async function ubahPos(c, id) {
  const p = await c.db.satu("SELECT id, kegiatan_id FROM pos WHERE id = ? AND user_id = ?", id, c.u.id);
  if (!p) return tidakAda();
  const f = await formData(c.req);
  const nama = potong(f.nama, 80), a = f.anggaran === "" ? 0 : bilangan(f.anggaran);
  if (!nama) return alih(`/kegiatan/${p.kegiatan_id}?galat=pos`);
  if (!(a >= 0 && a <= MAKS_RUPIAH)) return alih(`/kegiatan/${p.kegiatan_id}?galat=jumlah`);
  await c.db.ex("UPDATE pos SET nama = ?, anggaran = ? WHERE id = ? AND user_id = ?", nama, a, id, c.u.id);
  return alih(`/kegiatan/${p.kegiatan_id}`);
}

export async function hapusPos(c, id) {
  const p = await c.db.satu("SELECT kegiatan_id FROM pos WHERE id = ? AND user_id = ?", id, c.u.id);
  if (!p) return tidakAda();
  await c.db.ex("DELETE FROM pos WHERE id = ? AND user_id = ?", id, c.u.id); // transaksi tetap, pos jadi kosong
  return alih(`/kegiatan/${p.kegiatan_id}`);
}

// ---------- transaksi ----------
async function bacaTransaksi(c, kegiatanId, f) {
  const jumlah = bilangan(f.jumlah), uraian = potong(f.uraian, 200), tautan = potong(f.tautan_bukti, 500);
  if (!tanggalSah(f.tanggal)) return { galat: "tanggal" };
  if (!uraian) return { galat: "uraian" };
  if (!(jumlah >= 1 && jumlah <= MAKS_RUPIAH)) return { galat: "jumlah" };
  if (!tautanSah(tautan)) return { galat: "tautan" };
  const jenis = f.jenis === "masuk" ? "masuk" : "keluar";
  let posId = null;
  if (jenis === "keluar" && /^\d+$/.test(f.pos_id || "")) {
    const p = await c.db.satu("SELECT id FROM pos WHERE id = ? AND kegiatan_id = ? AND user_id = ?", Number(f.pos_id), kegiatanId, c.u.id);
    posId = p ? p.id : null;
  }
  return { tanggal: f.tanggal, jenis, posId, uraian, jumlah, noBukti: potong(f.no_bukti, 60), tautan, ada: f.ada_bukti === "1" || tautan !== "" };
}

export async function tambahTransaksi(c, id) {
  if (!(await ambilKegiatan(c, id))) return tidakAda();
  const t = await bacaTransaksi(c, id, await formData(c.req));
  if (t.galat) return alih(`/kegiatan/${id}?galat=${t.galat}`);
  const ok = await c.db.tx(async (tx) => {
    if (!(await langgananAktif(tx, c.u.id))) {
      const n = (await tx.satu("SELECT COUNT(*)::int AS n FROM transaksi WHERE user_id = ?", c.u.id)).n;
      if (n >= GRATIS_TRANSAKSI) return false;
    }
    await tx.ex(`INSERT INTO transaksi (kegiatan_id, user_id, tanggal, jenis, pos_id, uraian, jumlah, no_bukti, tautan_bukti, ada_bukti, dibuat)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, c.u.id, t.tanggal, t.jenis, t.posId, t.uraian, t.jumlah, t.noBukti, t.tautan, t.ada, sekarang());
    return true;
  });
  return alih(`/kegiatan/${id}${ok ? "" : "?galat=batas"}`);
}

export async function halamanTransaksi(c, id) {
  const t = await c.db.satu("SELECT * FROM transaksi WHERE id = ? AND user_id = ?", id, c.u.id);
  if (!t) return tidakAda();
  const pos = await c.db.q("SELECT id, nama FROM pos WHERE kegiatan_id = ? ORDER BY id", t.kegiatan_id);
  const galat = PESAN[c.url.searchParams.get("galat")];
  return halaman("Ubah transaksi", `<h1>Ubah transaksi</h1>${galat ? `<p class="galat">${esc(galat)}</p>` : ""}<div class="kartu"><form method="post" action="/transaksi/${id}">
<div class="dua"><label>Tanggal<input name="tanggal" type="date" value="${esc(t.tanggal)}" required></label>
<label>Jenis<select name="jenis"><option value="keluar"${t.jenis === "keluar" ? " selected" : ""}>Pengeluaran</option><option value="masuk"${t.jenis === "masuk" ? " selected" : ""}>Pemasukan</option></select></label></div>
<label>Uraian<input name="uraian" value="${esc(t.uraian)}" required maxlength="200"></label>
<div class="dua"><label>Jumlah (Rp)<input name="jumlah" inputmode="numeric" value="${t.jumlah}" required></label>
<label>Pos anggaran<select name="pos_id"><option value="">Tanpa pos</option>${pos.map((p) => `<option value="${p.id}"${p.id === t.pos_id ? " selected" : ""}>${esc(p.nama)}</option>`).join("")}</select></label></div>
<div class="dua"><label>Nomor nota/bukti<input name="no_bukti" value="${esc(t.no_bukti)}" maxlength="60"></label><label>Tautan foto bukti<input name="tautan_bukti" value="${esc(t.tautan_bukti)}" maxlength="500"></label></div>
<label class="cek"><input type="checkbox" name="ada_bukti" value="1"${t.ada_bukti ? " checked" : ""}>Bukti/nota sudah ada</label>
<div class="aksi"><button>Simpan</button><a class="tombol garis" href="/kegiatan/${t.kegiatan_id}">Batal</a></div></form></div>
<form method="post" action="/transaksi/${id}/hapus"><button class="bahaya">Hapus transaksi</button></form>`, { masuk: true, aktif: "Kegiatan" });
}

export async function simpanTransaksi(c, id) {
  const lama = await c.db.satu("SELECT kegiatan_id FROM transaksi WHERE id = ? AND user_id = ?", id, c.u.id);
  if (!lama) return tidakAda();
  const t = await bacaTransaksi(c, lama.kegiatan_id, await formData(c.req));
  if (t.galat) return alih(`/transaksi/${id}?galat=${t.galat}`);
  await c.db.ex(`UPDATE transaksi SET tanggal = ?, jenis = ?, pos_id = ?, uraian = ?, jumlah = ?, no_bukti = ?, tautan_bukti = ?, ada_bukti = ? WHERE id = ? AND user_id = ?`,
    t.tanggal, t.jenis, t.posId, t.uraian, t.jumlah, t.noBukti, t.tautan, t.ada, id, c.u.id);
  return alih(`/kegiatan/${lama.kegiatan_id}`);
}

export async function hapusTransaksi(c, id) {
  const t = await c.db.satu("SELECT kegiatan_id FROM transaksi WHERE id = ? AND user_id = ?", id, c.u.id);
  if (!t) return tidakAda();
  await c.db.ex("DELETE FROM transaksi WHERE id = ? AND user_id = ?", id, c.u.id);
  return alih(`/kegiatan/${t.kegiatan_id}`);
}

// ---------- draf LPJ ----------
export async function lpj(c, id) {
  const k = await ambilKegiatan(c, id);
  if (!k) return tidakAda();
  const h = await hitung(c.db, id);
  const masuk = await c.db.q("SELECT tanggal, uraian, jumlah, no_bukti FROM transaksi WHERE kegiatan_id = ? AND jenis = 'masuk' ORDER BY tanggal, id", id);
  const keluar = await c.db.q(
    `SELECT t.tanggal, t.uraian, t.jumlah, t.no_bukti, t.ada_bukti, t.pos_id FROM transaksi t WHERE t.kegiatan_id = ? AND t.jenis = 'keluar' ORDER BY t.tanggal, t.id`, id);
  const isi = (s, petunjuk) => (s ? `<p>${esc(s).replace(/\n/g, "<br>")}</p>` : `<div class="kosong tanpa-cetak">[Belum diisi] ${petunjuk} <a href="/kegiatan/${id}/pengaturan">Isi di Pengaturan</a></div>`);
  const rincian = (daftar) => daftar.map((t) => `<tr><td>${esc(tgl(t.tanggal))}</td><td>${esc(t.uraian)}</td><td>${t.no_bukti ? esc(t.no_bukti) : "–"}${t.ada_bukti === false ? " <b>(bukti belum ada)</b>" : ""}</td><td class="n">${rp(t.jumlah)}</td></tr>`).join("");
  const blokPos = [...h.pos.map((p) => ({ nama: p.nama, id: p.id })), ...(h.tanpaPos ? [{ nama: "Tanpa pos", id: null }] : [])].map((p) => {
    const baris = keluar.filter((t) => t.pos_id === p.id);
    if (!baris.length) return "";
    return `<h3>${esc(p.nama)}</h3><table><tr><th>Tanggal</th><th>Uraian</th><th>No. bukti</th><th class="n">Jumlah</th></tr>${rincian(baris)}</table>`;
  }).join("");
  const rekap = h.pos.map((p) => `<tr><td>${esc(p.nama)}</td><td class="n">${rp(p.anggaran)}</td><td class="n">${rp(p.realisasi)}</td><td class="n">${rp(p.anggaran - p.realisasi)}</td></tr>`).join("")
    + (h.tanpaPos ? `<tr><td>Tanpa pos</td><td class="n">${rp(0)}</td><td class="n">${rp(h.tanpaPos)}</td><td class="n">${rp(-h.tanpaPos)}</td></tr>` : "");
  const periode = tgl(k.mulai) ? tgl(k.mulai) + (tgl(k.selesai) && k.selesai !== k.mulai ? " – " + tgl(k.selesai) : "") : "";
  const ttd = (peran, nama) => `<div><span>${peran}</span><b>${nama ? esc(nama) : "( ........................ )"}</b></div>`;
  return halaman("Draf LPJ", `<div class="tanpa-cetak kartu"><div class="baris"><span><b>Draf otomatis.</b> Periksa isinya sebelum diserahkan; format resmi mengikuti aturan fakultas atau organisasi Anda.</span>
<div class="aksi" style="margin:0"><button id="cetak">Cetak / simpan PDF</button><a class="tombol garis" href="/kegiatan/${id}">Kembali</a></div></div></div>
<div class="kertas"><h1>LAPORAN PERTANGGUNGJAWABAN KEUANGAN</h1><p class="sub"><b>${esc(k.nama)}</b>${k.organisasi ? `<br>${esc(k.organisasi)}` : ""}${periode ? `<br>${esc(periode)}` : ""}${k.tempat ? `<br>${esc(k.tempat)}` : ""}</p>
<h3>A. Latar belakang</h3>${isi(k.latar, "Tulis latar belakang kegiatan.")}<h3>B. Tujuan</h3>${isi(k.tujuan, "Tulis tujuan kegiatan.")}
<h3>C. Ringkasan keuangan</h3><table><tr><td>Total pemasukan</td><td class="n">${rp(h.masuk)}</td></tr><tr><td>Total pengeluaran</td><td class="n">${rp(h.keluar)}</td></tr><tr><th>Saldo akhir kas</th><th class="n">${rp(h.saldo)}</th></tr></table>
<h3>D. Pemasukan</h3>${masuk.length ? `<table><tr><th>Tanggal</th><th>Sumber</th><th>No. bukti</th><th class="n">Jumlah</th></tr>${rincian(masuk)}<tr><th colspan="3">Total</th><th class="n">${rp(h.masuk)}</th></tr></table>` : `<p>Tidak ada pemasukan tercatat.</p>`}
<h3>E. Anggaran dan realisasi</h3><table><tr><th>Pos</th><th class="n">Anggaran</th><th class="n">Realisasi</th><th class="n">Selisih</th></tr>${rekap}
<tr><th>Total</th><th class="n">${rp(h.anggaran)}</th><th class="n">${rp(h.keluar)}</th><th class="n">${rp(h.anggaran - h.keluar)}</th></tr></table>
<h3>F. Rincian pengeluaran per pos</h3>${blokPos || "<p>Tidak ada pengeluaran tercatat.</p>"}
${h.tanpaBukti ? `<p class="tanpa-cetak catatan">${h.tanpaBukti} pengeluaran belum ditandai punya bukti. Lengkapi di dasbor sebelum menyerahkan LPJ.</p>` : ""}
<div class="tt">${ttd("Ketua Pelaksana", k.ketua)}${ttd("Bendahara", k.bendahara)}</div></div>`,
  { masuk: true, aktif: "Kegiatan", skrip: `document.getElementById("cetak").addEventListener("click",function(){window.print()});` });
}

// ---------- ekspor CSV (berlangganan) ----------
const sel = (v) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // cegah injeksi rumus di Excel
  return `"${s.replace(/"/g, '""')}"`;
};

export async function ekspor(c, id) {
  const k = await ambilKegiatan(c, id);
  if (!k) return tidakAda();
  if (!(await langgananAktif(c.db, c.u.id))) return alih(`/kegiatan/${id}?galat=batas`);
  const rows = await c.db.q(`SELECT t.tanggal, t.jenis, p.nama AS pos, t.uraian, t.jumlah, t.no_bukti, t.ada_bukti, t.tautan_bukti
    FROM transaksi t LEFT JOIN pos p ON p.id = t.pos_id WHERE t.kegiatan_id = ? ORDER BY t.tanggal, t.id`, id);
  const csv = "\uFEFF" + ["Tanggal,Jenis,Pos,Uraian,Jumlah,No bukti,Bukti ada,Tautan bukti",
    ...rows.map((r) => [r.tanggal, r.jenis === "masuk" ? "Pemasukan" : "Pengeluaran", r.pos ?? "", r.uraian, r.jumlah, r.no_bukti, r.ada_bukti ? "ya" : "tidak", r.tautan_bukti].map(sel).join(","))].join("\r\n");
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="kas-kegiatan-${id}.csv"`, "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
