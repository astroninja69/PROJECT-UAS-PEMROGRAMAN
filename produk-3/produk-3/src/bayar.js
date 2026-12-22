// Langganan lewat SumoPod (QRIS). Alur: buat pembayaran di SumoPod -> arahkan pengguna ke payment_link_url
// -> SumoPod memanggil /webhook/sumopod (header X-Webhook-Token) -> langganan aktif.
// MODE: sandbox | live | simulasi (simulasi hanya jalan di localhost). Belum diuji ke SumoPod sungguhan.
import { halaman, esc, rp, tgl } from "./ui.js";
import { acak, sama, sekarang, alih } from "./akun.js";
import { langgananAktif, GRATIS_KEGIATAN, GRATIS_TRANSAKSI } from "./kegiatan.js";

export const PAKET = { dasar: { nama: "Dasar", harga: 25000, hari: 30 } };
const POLA_ORDER = /^ord_[a-f0-9]{20}$/;
const NAMA_STATUS = { menunggu: "menunggu pembayaran", lunas: "lunas", kedaluwarsa: "kedaluwarsa", gagal: "gagal" };
export const SANDBOX = "https://api-pay-sandbox.sumopod.com";

const simulasi = (c) => c.env.MODE === "simulasi" && !c.env.VERCEL && ["localhost", "127.0.0.1"].includes(c.url.hostname);

function alamatApi(env) {
  if (env.SUMOPOD_BASE) return env.SUMOPOD_BASE.replace(/\/+$/, "");
  return env.MODE === "live" ? "" : SANDBOX; // live wajib diisi eksplisit
}

// Aktifkan langganan sekali saja (idempoten) dan perpanjang dari masa aktif yang masih berjalan.
export async function aktifkan(db, p) {
  return db.tx(async (t) => {
    const ubah = await t.ex("UPDATE pembayaran SET status = 'lunas' WHERE order_id = ? AND status <> 'lunas'", p.order_id);
    if (!ubah) return false;
    const l = await t.satu("SELECT sampai FROM langganan WHERE user_id = ?", p.user_id);
    const dasar = Math.max(l?.sampai ?? 0, sekarang());
    await t.ex(`INSERT INTO langganan (user_id, paket, sampai) VALUES (?, ?, ?)
      ON CONFLICT (user_id) DO UPDATE SET paket = EXCLUDED.paket, sampai = EXCLUDED.sampai`, p.user_id, p.paket, dasar + PAKET[p.paket].hari * 86400);
    return true;
  });
}

const gagal = (pesan, status) => halaman("Pembayaran", `<div class="kartu sempit"><p class="galat">${esc(pesan)}</p><p><a href="/akun">Kembali ke Akun</a></p></div>`, { status, masuk: true, aktif: "Akun" });

export async function mulai(c, kunci) {
  const paket = PAKET[kunci];
  if (!paket) return gagal("Paket tidak ada.", 404);
  const orderId = `ord_${acak(10)}`;
  const t = sekarang();
  if (simulasi(c)) {
    await c.db.ex("INSERT INTO pembayaran (order_id, user_id, paket, jumlah, status, dibuat) VALUES (?, ?, ?, ?, 'menunggu', ?)", orderId, c.u.id, kunci, paket.harga, t);
    return alih(`/bayar/${orderId}`);
  }
  const base = alamatApi(c.env);
  if (!c.env.SUMOPOD_API_KEY || !base) return gagal("Pembayaran belum dikonfigurasi di server (kunci atau alamat SumoPod belum diatur).", 503);
  let r, j;
  try {
    r = await fetch(`${base}/api/v1/payments`, {
      method: "POST",
      headers: { "content-type": "application/json", "accept": "application/json", "user-agent": "KasPanitia/1.0", "X-Api-Key": c.env.SUMOPOD_API_KEY.trim() },
      body: JSON.stringify({ order_id: orderId, amount: paket.harga, currency: "IDR", payment_method_type_code: "QRIS" }),
      signal: AbortSignal.timeout(10000),
    });
    const teks = await r.text();
    try { j = JSON.parse(teks); } catch { j = {}; }
    if (!r.ok) {
      const judul = /<title>([^<]{0,120})/i.exec(teks)?.[1]?.trim();
      const kode = /Error code:?\s*(\d{3,4})/i.exec(teks)?.[1];
      console.error("sumopod menolak", r.status, JSON.stringify({ judul, kode, cf: r.headers.get("cf-mitigated"), server: r.headers.get("server"), tipe: r.headers.get("content-type"), awal: judul || kode ? undefined : teks.slice(0, 200).replace(/\s+/g, " ") }));
    }
  } catch (e) {
    console.error("sumopod gagal", e?.message);
    return gagal("Layanan pembayaran tidak dapat dihubungi. Coba lagi nanti.", 502);
  }
  const d = j.data ?? j;
  const link = d.payment_link_url;
  if (!r.ok || typeof link !== "string" || !link.startsWith("https://")) {
    if (r.ok) console.error("sumopod membalas tanpa payment_link_url");
    return gagal("Pembayaran gagal dibuat. Coba lagi nanti.", 502);
  }
  await c.db.ex("INSERT INTO pembayaran (order_id, user_id, paket, jumlah, status, payment_id, link, dibuat) VALUES (?, ?, ?, ?, 'menunggu', ?, ?, ?)",
    orderId, c.u.id, kunci, paket.harga, d.payment_id ? String(d.payment_id) : null, link, t);
  return new Response(null, { status: 303, headers: { location: link } });
}

export async function halamanBayar(c, id) {
  const p = await c.db.satu("SELECT order_id, user_id, paket, jumlah, status, link, dibuat FROM pembayaran WHERE order_id = ? AND user_id = ?", id, c.u.id);
  if (!p) return gagal("Tagihan tidak ditemukan.", 404);
  const paket = PAKET[p.paket];
  const opsi = { masuk: true, aktif: "Akun" };
  if (p.status === "lunas") {
    const sampai = await langgananAktif(c.db, c.u.id);
    return halaman("Pembayaran", `<div class="kartu sempit" style="text-align:center"><span class="ikon" style="font-size:46px">✅</span><h1>Pembayaran berhasil</h1>
<p>Paket ${esc(paket.nama)} aktif${sampai ? ` sampai ${esc(tgl(new Date(sampai * 1000 + 7 * 3600e3).toISOString().slice(0, 10)))}` : ""}. Kegiatan dan transaksi tanpa batas, plus ekspor CSV.</p>
<div class="aksi" style="justify-content:center"><a class="tombol" href="/app">Ke kegiatan</a><a class="tombol garis" href="/akun">Ke Akun</a></div></div>`, opsi);
  }
  const sim = simulasi(c) ? `<p class="catatan">SIMULASI lokal: tidak ada uang sungguhan.</p><form method="post" action="/bayar/${esc(p.order_id)}/simulasi"><button>Simulasikan bayar</button></form>` : "";
  const tombolLink = p.link ? `<p><a class="tombol" href="${esc(p.link)}" rel="noopener">Buka halaman pembayaran (QRIS)</a></p>` : "";
  return halaman("Pembayaran", `<div class="kartu sempit" style="text-align:center"><h1>Tagihan ${esc(NAMA_STATUS[p.status] ?? p.status)}</h1>
<p class="angka">${rp(p.jumlah)}</p><p class="kecil">Paket ${esc(paket.nama)} · ${paket.hari} hari · ${esc(p.order_id)}</p>${p.status === "menunggu" ? `${tombolLink}${sim}
<p class="kecil">Setelah membayar, paket aktif otomatis begitu SumoPod mengabari server (biasanya beberapa detik).</p>
<a class="tombol garis" href="/bayar/${esc(p.order_id)}">Muat ulang status</a>` : `<p>Tagihan ini tidak bisa dibayar lagi.</p><form method="post" action="/langganan/${esc(p.paket)}"><button>Buat tagihan baru</button></form>`}
<p class="kecil"><a href="/akun">Kembali ke Akun</a></p></div>`, opsi);
}

export async function bayarSimulasi(c, id) {
  if (!simulasi(c)) return gagal("Tidak tersedia.", 404);
  const p = await c.db.satu("SELECT order_id, user_id, paket, status FROM pembayaran WHERE order_id = ? AND user_id = ?", id, c.u.id);
  if (p) await aktifkan(c.db, p);
  return alih(`/bayar/${id}`);
}

export async function konfirmasiBatal(c) {
  const sampai = await langgananAktif(c.db, c.u.id);
  if (!sampai) return alih("/akun");
  return halaman("Akun", `<div class="kartu sempit"><h1>Batalkan langganan?</h1><p>Fitur berbayar langsung nonaktif dan akun kembali ke paket gratis (${GRATIS_KEGIATAN} kegiatan, ${GRATIS_TRANSAKSI} transaksi). Sisa masa aktif tidak dikembalikan. Data Anda tetap tersimpan.</p>
<div class="aksi"><form method="post" action="/langganan/batal"><button class="bahaya">Ya, batalkan langganan</button></form><a class="tombol garis" href="/akun">Kembali</a></div></div>`, { masuk: true, aktif: "Akun" });
}
export async function batalkan(c) {
  await c.db.ex("DELETE FROM langganan WHERE user_id = ?", c.u.id);
  return alih("/akun?batal=1");
}

export async function kartuLangganan(c, info = "") {
  const sampai = await langgananAktif(c.db, c.u.id);
  const riwayat = await c.db.q("SELECT order_id, jumlah, status FROM pembayaran WHERE user_id = ? ORDER BY dibuat DESC LIMIT 5", c.u.id);
  const paket = PAKET.dasar;
  const tglAkhir = sampai ? tgl(new Date(sampai * 1000 + 7 * 3600e3).toISOString().slice(0, 10)) : "";
  const aktif = sampai
    ? `<p>✅ Aktif sampai ${esc(tglAkhir)} (paket ${esc(paket.nama)}).</p><div class="aksi"><form method="post" action="/langganan/dasar"><button class="garis">Perpanjang ${rp(paket.harga)} / ${paket.hari} hari</button></form><a class="tombol garis" href="/langganan/batal">Batalkan langganan</a></div>`
    : `<p>Paket gratis: ${GRATIS_KEGIATAN} kegiatan dan ${GRATIS_TRANSAKSI} transaksi.</p><form method="post" action="/langganan/dasar"><button>Berlangganan ${rp(paket.harga)} / ${paket.hari} hari (QRIS)</button></form><p class="kecil">Kegiatan dan transaksi tanpa batas, ekspor CSV. Harga uji, belum divalidasi ke pengguna.</p>`;
  const daftar = riwayat.map((b) => `<li><a href="/bayar/${esc(b.order_id)}">${esc(b.order_id)}</a>: ${rp(b.jumlah)}, ${esc(NAMA_STATUS[b.status] ?? b.status)}</li>`).join("") || "<li>Belum ada pembayaran</li>";
  return `<div class="kartu"><h2>Langganan</h2>${info ? `<p class="sukses">${esc(info)}</p>` : ""}${aktif}<ul class="kecil">${daftar}</ul></div>`;
}

export async function webhook(c) {
  if (c.req.method !== "POST") return new Response("metode tidak didukung", { status: 405 });
  const token = c.req.headers.get("X-Webhook-Token") || "";
  if (!c.env.WEBHOOK_TOKEN || !(await sama(token, c.env.WEBHOOK_TOKEN))) return new Response("tidak sah", { status: 401 });
  const body = await c.req.json().catch(() => null);
  if (!body || typeof body !== "object") return new Response("badan tidak valid", { status: 400 });
  const peristiwa = body.event_type ?? body.event ?? body.type ?? ""; // SumoPod memakai event_type
  const d = body.data ?? body;
  if (peristiwa === "payment.test") return Response.json({ ok: true, uji: true });
  const orderId = String(d.order_id ?? "");
  if (!POLA_ORDER.test(orderId)) return Response.json({ diabaikan: "order tidak dikenal" });
  const p = await c.db.satu("SELECT order_id, user_id, paket, jumlah, status FROM pembayaran WHERE order_id = ?", orderId);
  if (!p) return Response.json({ diabaikan: "order tidak dikenal" });
  if (peristiwa === "payment.completed") {
    if (Number(d.amount) !== p.jumlah) return Response.json({ diabaikan: "nominal tidak cocok" });
    if (p.status === "lunas") return Response.json({ ok: true, ulang: true });
    await aktifkan(c.db, p);
    return Response.json({ ok: true });
  }
  if (peristiwa === "payment.failed" || peristiwa === "payment.expired") {
    await c.db.ex("UPDATE pembayaran SET status = ? WHERE order_id = ? AND status = 'menunggu'", peristiwa === "payment.failed" ? "gagal" : "kedaluwarsa", orderId);
    return Response.json({ ok: true });
  }
  return Response.json({ diabaikan: "peristiwa tidak dikenal" });
}
