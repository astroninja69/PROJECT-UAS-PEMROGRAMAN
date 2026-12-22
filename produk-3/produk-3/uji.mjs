// Uji alur lengkap tanpa jaringan: Postgres sungguhan (PGlite) di memori dan fetch SumoPod tiruan.
import { tangani } from "./src/app.js";
import { PAKET } from "./src/bayar.js";

const env = { MODE: "simulasi", WEBHOOK_TOKEN: "token-uji-webhook", SUMOPOD_API_KEY: "kunci-uji", SUMOPOD_BASE: "https://sumopod.uji" };
let lolos = 0, gagal = 0;
const cek = (nama, ok, info = "") => { if (ok) lolos++; else { gagal++; console.log("GAGAL:", nama, info); } };

class Klien {
  constructor(e = env) { this.cookie = ""; this.env = e; }
  async kirim(metode, jalur, data, { host = "localhost", asal, header = {}, lengkap = false } = {}) {
    const h = { host, ...header };
    if (this.cookie) h.cookie = this.cookie;
    if (asal) h.origin = asal;
    let body;
    if (data && typeof data === "object") { body = new URLSearchParams(data); }
    const res = await tangani(new Request(`http://${host}${jalur}`, { method: metode, headers: h, body, redirect: "manual" }), this.env);
    const sc = res.headers.getSetCookie?.() ?? [];
    for (const s of sc) { const [kv] = s.split(";"); const [k, v] = kv.split("="); this.cookie = v ? `${k}=${v}` : ""; }
    const teks = await res.text();
    return { status: res.status, teks, lokasi: res.headers.get("location"), h: res.headers };
  }
  get(j, o) { return this.kirim("GET", j, null, o); }
  post(j, d = {}, o) { return this.kirim("POST", j, d, o); }
}

async function daftarAkun(email, sandi = "rahasia-panjang") {
  const k = new Klien();
  const r = await k.post("/daftar", { email, sandi });
  return { k, r };
}
const idDari = (lokasi) => Number(lokasi.match(/\/(\d+)/)[1]);

// ---- dasar
{
  const k = new Klien();
  cek("beranda 200", (await k.get("/")).status === 200);
  cek("sehat", (await k.get("/sehat")).status === 200);
  cek("rute asing 404", (await k.get("/tidak-ada")).status === 404);
  cek("/app tanpa login diarahkan", (await k.get("/app")).lokasi === "/masuk");
  const csp = (await k.get("/")).h.get("content-security-policy");
  cek("CSP ketat", csp.includes("default-src 'none'") && !csp.includes("script-src"));
}

// ---- akun
const A = await daftarAkun("a@uji.id");
cek("daftar mengarah ke /app + cookie", A.r.status === 303 && A.r.lokasi === "/app" && A.k.cookie.startsWith("sesi="));
cek("daftar email ganda 409", (await new Klien().post("/daftar", { email: "a@uji.id", sandi: "rahasia-panjang" })).status === 409);
cek("daftar sandi pendek 400", (await new Klien().post("/daftar", { email: "x@uji.id", sandi: "pendek" })).status === 400);
cek("daftar email salah 400", (await new Klien().post("/daftar", { email: "bukan-email", sandi: "rahasia-panjang" })).status === 400);
cek("masuk salah 401", (await new Klien().post("/masuk", { email: "a@uji.id", sandi: "salah-salah" })).status === 401);
cek("masuk benar", (await new Klien().post("/masuk", { email: "a@uji.id", sandi: "rahasia-panjang" })).lokasi === "/app");
{
  const k = new Klien();
  let terakhir;
  for (let i = 0; i < 9; i++) terakhir = await k.post("/masuk", { email: "kunci@uji.id", sandi: "salah-salah" });
  cek("pembatas percobaan masuk 429", terakhir.status === 429);
}
cek("CSRF: asal lain ditolak", (await A.k.post("/kegiatan", { nama: "X" }, { asal: "https://jahat.example" })).status === 403);
cek("asal sama diterima", (await new Klien().post("/masuk", { email: "a@uji.id", sandi: "rahasia-panjang" }, { asal: "http://localhost" })).lokasi === "/app");

// ---- kegiatan gratis
let r = await A.k.post("/kegiatan", { nama: "Seminar <b>Nasional</b>", organisasi: "HMJ Uji", mulai: "2027-01-10", selesai: "2027-01-11" });
cek("buat kegiatan", r.status === 303 && /^\/kegiatan\/\d+$/.test(r.lokasi), r.lokasi);
const KID = idDari(r.lokasi);
cek("kegiatan kedua ditolak (gratis)", (await A.k.post("/kegiatan", { nama: "Kedua" })).lokasi === "/app?galat=batas");
cek("nama kosong ditolak", (await A.k.post("/kegiatan", { nama: "  " })).lokasi === "/app?galat=nama");
let d = await A.k.get(`/kegiatan/${KID}`);
cek("dasbor tampil dan nama di-escape", d.status === 200 && d.teks.includes("Seminar &lt;b&gt;Nasional&lt;/b&gt;") && !d.teks.includes("<b>Nasional</b>"));
cek("5 pos bawaan", ["Konsumsi", "Perlengkapan", "Publikasi dan dokumentasi", "Transportasi", "Lain-lain"].every((p) => d.teks.includes(p)));
const posId = Number(d.teks.match(/action="\/pos\/(\d+)"/)[1]);

// ---- pos
cek("anggaran pos diubah", (await A.k.post(`/pos/${posId}`, { nama: "Konsumsi", anggaran: "1.000.000" })).lokasi === `/kegiatan/${KID}`);
cek("anggaran negatif ditolak", (await A.k.post(`/pos/${posId}`, { nama: "Konsumsi", anggaran: "-5" })).lokasi.includes("galat=jumlah"));
cek("tambah pos", (await A.k.post(`/kegiatan/${KID}/pos`, { nama: "Sewa gedung", anggaran: "500000" })).lokasi === `/kegiatan/${KID}`);

// ---- transaksi
const T = (o) => A.k.post(`/kegiatan/${KID}/transaksi`, { tanggal: "2027-01-05", jenis: "keluar", uraian: "Nasi kotak", jumlah: "250000", pos_id: String(posId), ...o });
cek("tambah pengeluaran", (await T({})).lokasi === `/kegiatan/${KID}`);
cek("tambah pemasukan", (await T({ jenis: "masuk", uraian: "Kas HMJ", jumlah: "2.000.000", pos_id: "" })).lokasi === `/kegiatan/${KID}`);
cek("jumlah nol ditolak", (await T({ jumlah: "0" })).lokasi.includes("galat=jumlah"));
cek("jumlah huruf ditolak", (await T({ jumlah: "abc" })).lokasi.includes("galat=jumlah"));
cek("jumlah > 1 miliar ditolak", (await T({ jumlah: "1000000001" })).lokasi.includes("galat=jumlah"));
cek("tanggal tidak ada ditolak", (await T({ tanggal: "2027-02-30" })).lokasi.includes("galat=tanggal"));
cek("uraian kosong ditolak", (await T({ uraian: " " })).lokasi.includes("galat=uraian"));
cek("tautan javascript: ditolak", (await T({ tautan_bukti: "javascript:alert(1)" })).lokasi.includes("galat=tautan"));
cek("tautan https diterima + bukti otomatis ada", (await T({ uraian: "Spanduk", jumlah: "100000", tautan_bukti: "https://drive.example/nota1", ada_bukti: "" })).lokasi === `/kegiatan/${KID}`);
cek("pos milik orang lain diabaikan", (await T({ uraian: "Pos asing", jumlah: "1000", pos_id: "999999" })).lokasi === `/kegiatan/${KID}`);
await T({ uraian: "<script>x</script>", jumlah: "50000", ada_bukti: "1" });

d = await A.k.get(`/kegiatan/${KID}`);
// pengeluaran: 250.000 + 100.000 + 1.000 + 50.000 = 401.000; pemasukan 2.000.000; saldo 1.599.000
cek("total pemasukan", d.teks.includes("Rp2.000.000"));
cek("total pengeluaran", d.teks.includes("Rp401.000"), d.teks.match(/Pengeluaran<\/span><span[^>]*>[^<]*/)?.[0]);
cek("saldo", d.teks.includes("Rp1.599.000"));
cek("peringatan bukti belum ada (2 tanpa bukti)", d.teks.includes("2 pengeluaran belum ditandai punya bukti"));
cek("peringatan pengeluaran tanpa pos", d.teks.includes("Rp1.000 belum dimasukkan ke pos"));
cek("script di uraian di-escape", d.teks.includes("&lt;script&gt;x&lt;/script&gt;") && !d.teks.includes("<script>x</script>"));
cek("tautan bukti aman", d.teks.includes('rel="noopener noreferrer"'));
cek("filter pemasukan", (await A.k.get(`/kegiatan/${KID}?jenis=masuk`)).teks.includes("Kas HMJ"));

// ---- ubah dan hapus transaksi
const trxId = Number(d.teks.match(/href="\/transaksi\/(\d+)"/)[1]);
cek("halaman ubah transaksi", (await A.k.get(`/transaksi/${trxId}`)).status === 200);
cek("simpan ubah transaksi", (await A.k.post(`/transaksi/${trxId}`, { tanggal: "2027-01-06", jenis: "keluar", uraian: "Diubah", jumlah: "50000", ada_bukti: "1" })).lokasi === `/kegiatan/${KID}`);
cek("hapus transaksi", (await A.k.post(`/transaksi/${trxId}/hapus`)).lokasi === `/kegiatan/${KID}`);

// ---- isolasi antar pengguna
{
  const B = await daftarAkun("b@uji.id");
  const trxA = Number((await A.k.get(`/kegiatan/${KID}`)).teks.match(/href="\/transaksi\/(\d+)"/)[1]);
  cek("B tidak bisa buka dasbor A", (await B.k.get(`/kegiatan/${KID}`)).status === 404);
  cek("B tidak bisa buka LPJ A", (await B.k.get(`/kegiatan/${KID}/lpj`)).status === 404);
  cek("B tidak bisa buka transaksi A", (await B.k.get(`/transaksi/${trxA}`)).status === 404);
  cek("B tidak bisa ubah pos A", (await B.k.post(`/pos/${posId}`, { nama: "Retas", anggaran: "1" })).status === 404);
  cek("B tidak bisa hapus transaksi A", (await B.k.post(`/transaksi/${trxA}/hapus`)).status === 404);
  cek("B tidak bisa tambah transaksi ke kegiatan A", (await B.k.post(`/kegiatan/${KID}/transaksi`, { tanggal: "2027-01-05", jenis: "keluar", uraian: "x", jumlah: "1" })).status === 404);
  cek("B tidak bisa hapus kegiatan A", (await B.k.post(`/kegiatan/${KID}/hapus`, { yakin: "1" })).lokasi === "/app");
  cek("kegiatan A masih ada", (await A.k.get(`/kegiatan/${KID}`)).status === 200);
  cek("daftar B tidak memuat kegiatan A", !(await B.k.get("/app")).teks.includes("HMJ Uji"));
}

// ---- LPJ
await A.k.post(`/kegiatan/${KID}/pengaturan`, { nama: "Seminar Nasional", organisasi: "HMJ Uji", tempat: "Aula Utama", mulai: "2027-01-10", selesai: "2027-01-11", ketua: "Budi Contoh", bendahara: "Sari Contoh", latar: "Latar <i>uji</i>\nbaris dua", tujuan: "" });
const L = await A.k.get(`/kegiatan/${KID}/lpj`);
cek("LPJ tampil", L.status === 200 && L.teks.includes("LAPORAN PERTANGGUNGJAWABAN KEUANGAN"));
cek("LPJ berisi nama, tempat, periode", L.teks.includes("Aula Utama") && L.teks.includes("10 Januari 2027 – 11 Januari 2027"));
// transaksi 50.000 sudah dihapus di atas: pengeluaran 351.000, saldo 1.649.000
cek("LPJ ringkasan benar", L.teks.includes("Rp1.649.000") && L.teks.includes("Rp2.000.000") && L.teks.includes("Rp351.000"));
cek("LPJ anggaran vs realisasi", L.teks.includes("Rp1.000.000") && L.teks.includes("Rp500.000"));
cek("LPJ tanda tangan", L.teks.includes("Budi Contoh") && L.teks.includes("Sari Contoh"));
cek("LPJ latar di-escape dan baris baru", L.teks.includes("Latar &lt;i&gt;uji&lt;/i&gt;<br>baris dua"));
cek("LPJ tujuan kosong ditandai belum diisi", L.teks.includes("[Belum diisi] Tulis tujuan kegiatan."));
cek("LPJ memakai skrip bernonce", /script-src 'nonce-[a-f0-9]{32}'/.test(L.h.get("content-security-policy")) && /<script nonce="[a-f0-9]{32}">/.test(L.teks));
cek("LPJ menandai bukti belum ada", L.teks.includes("bukti belum ada"));

// ---- batas transaksi gratis dan ekspor CSV terkunci
{
  const G = await daftarAkun("g@uji.id");
  const kid = idDari((await G.k.post("/kegiatan", { nama: "Batas" })).lokasi);
  let akhir;
  for (let i = 0; i < 31; i++) akhir = await G.k.post(`/kegiatan/${kid}/transaksi`, { tanggal: "2027-01-05", jenis: "masuk", uraian: `t${i}`, jumlah: "1000" });
  cek("transaksi ke-31 ditolak (gratis)", akhir.lokasi === `/kegiatan/${kid}?galat=batas`);
  const hitung = ((await G.k.get(`/kegiatan/${kid}`)).teks.match(/class="trx"/g) || []).length;
  cek("tepat 30 transaksi tersimpan", hitung === 30, hitung);
  cek("CSV terkunci untuk gratis", (await G.k.get(`/kegiatan/${kid}/ekspor.csv`)).lokasi === `/kegiatan/${kid}?galat=batas`);

  // ---- pembayaran simulasi lokal
  cek("akun menampilkan harga", (await G.k.get("/akun")).teks.includes("Rp25.000"));
  const m = await G.k.post("/langganan/dasar");
  cek("mulai langganan simulasi", /^\/bayar\/ord_[a-f0-9]{20}$/.test(m.lokasi), m.lokasi);
  const hal = await G.k.get(m.lokasi);
  cek("halaman bayar simulasi", hal.teks.includes("Simulasikan bayar") && hal.teks.includes("Rp25.000"));
  cek("simulasi ditolak di host bukan localhost", (await G.k.post(`${m.lokasi}/simulasi`, {}, { host: "kaspanitia.example.com" })).status === 404);
  cek("simulasi ditolak bila VERCEL ada", (await new Klien({ ...env, VERCEL: "1" }).post(`${m.lokasi}/simulasi`)).status !== 200);
  await G.k.post(`${m.lokasi}/simulasi`);
  cek("setelah bayar: lunas", (await G.k.get(m.lokasi)).teks.includes("Pembayaran berhasil"));
  cek("transaksi ke-31 kini diterima", (await G.k.post(`/kegiatan/${kid}/transaksi`, { tanggal: "2027-01-05", jenis: "masuk", uraian: "lagi", jumlah: "1000" })).lokasi === `/kegiatan/${kid}`);
  cek("kegiatan kedua kini diterima", /^\/kegiatan\/\d+$/.test((await G.k.post("/kegiatan", { nama: "Kegiatan dua" })).lokasi));
  const csv = await G.k.get(`/kegiatan/${kid}/ekspor.csv`);
  const mentah = new Uint8Array(await (await tangani(new Request(`http://localhost/kegiatan/${kid}/ekspor.csv`, { headers: { cookie: G.k.cookie } }), env)).arrayBuffer());
cek("CSV berlangganan", csv.status === 200 && csv.h.get("content-type").startsWith("text/csv") && csv.teks.startsWith("Tanggal,Jenis,Pos,Uraian"));
cek("CSV diawali BOM UTF-8 untuk Excel", mentah[0] === 0xEF && mentah[1] === 0xBB && mentah[2] === 0xBF);
  cek("CSV 31 baris data", csv.teks.trim().split("\r\n").length === 32);
  // injeksi rumus
  await G.k.post(`/kegiatan/${kid}/transaksi`, { tanggal: "2027-01-05", jenis: "masuk", uraian: '=HYPERLINK("http://x")', jumlah: "1" });
  cek("CSV mencegah injeksi rumus", (await G.k.get(`/kegiatan/${kid}/ekspor.csv`)).teks.includes(`"'=HYPERLINK(""http://x"")"`));
  cek("batalkan langganan", (await G.k.post("/langganan/batal")).lokasi === "/akun?batal=1");
  cek("CSV terkunci lagi", (await G.k.get(`/kegiatan/${kid}/ekspor.csv`)).status === 303);

  // ---- hapus akun
  cek("hapus akun sandi salah", (await G.k.post("/akun/hapus", { sandi: "salah-salah" })).lokasi === "/akun?galat=sandi");
  cek("hapus akun benar", (await G.k.post("/akun/hapus", { sandi: "rahasia-panjang" })).lokasi === "/");
  cek("setelah hapus, login gagal", (await new Klien().post("/masuk", { email: "g@uji.id", sandi: "rahasia-panjang" })).status === 401);
}

// ---- di Vercel tanpa database: gagal tertutup
{
  const r = await new Klien({ ...env, VERCEL_ENV: "production" }).get("/app");
  cek("Vercel tanpa DATABASE_URL -> 503, bukan database sementara", r.status === 503 && r.teks.includes("Database belum dihubungkan"), r.status);
}

// ---- SumoPod (fetch tiruan) dan webhook
{
  const S = await daftarAkun("s@uji.id");
  const envLive = { ...env, MODE: "sandbox" };
  S.k.env = envLive;
  const asli = globalThis.fetch;
  let panggilan = [];
  const tiruan = (balas) => (globalThis.fetch = async (u, o) => { panggilan.push({ u, o }); return balas(u, o); });

  tiruan(() => new Response(JSON.stringify({ data: { payment_id: "pay_1", payment_link_url: "https://pay.sumopod.uji/abc" } }), { status: 200 }));
  const m = await S.k.post("/langganan/dasar");
  cek("SumoPod: dialihkan ke payment_link_url", m.status === 303 && m.lokasi === "https://pay.sumopod.uji/abc", m.lokasi);
  const p = panggilan[0], badan = JSON.parse(p.o.body);
  cek("SumoPod: endpoint dan header", p.u === "https://sumopod.uji/api/v1/payments" && p.o.headers["X-Api-Key"] === "kunci-uji");
  cek("SumoPod: badan permintaan", badan.amount === PAKET.dasar.harga && badan.currency === "IDR" && badan.payment_method_type_code === "QRIS" && /^ord_[a-f0-9]{20}$/.test(badan.order_id));
  const orderId = badan.order_id;
  const hal = await S.k.get(`/bayar/${orderId}`);
  cek("halaman tagihan menunggu + tombol QRIS", hal.teks.includes("menunggu pembayaran") && hal.teks.includes("https://pay.sumopod.uji/abc") && !hal.teks.includes("Simulasikan"));

  const wh = (data, token = env.WEBHOOK_TOKEN, event = "payment.completed") => new Klien().post("/webhook/sumopod", {}, {}).then(() => tangani(new Request("http://localhost/webhook/sumopod", { method: "POST", headers: { "content-type": "application/json", "X-Webhook-Token": token, origin: "https://sumopod.uji" }, body: JSON.stringify({ event_type: event, data }) }), envLive));
  cek("webhook GET ditolak", (await new Klien().get("/webhook/sumopod")).status === 405);
  cek("webhook token salah 401", (await wh({ order_id: orderId, amount: 25000 }, "salah")).status === 401);
  cek("webhook tanpa WEBHOOK_TOKEN di server 401", (await tangani(new Request("http://localhost/webhook/sumopod", { method: "POST", headers: { "X-Webhook-Token": "" }, body: "{}" }), { ...envLive, WEBHOOK_TOKEN: "" })).status === 401);
  cek("webhook order tak dikenal diabaikan", (await (await wh({ order_id: "ord_" + "0".repeat(20), amount: 25000 })).json()).diabaikan === "order tidak dikenal");
  cek("webhook order format salah diabaikan", (await (await wh({ order_id: "'; DROP TABLE pengguna;--", amount: 25000 })).json()).diabaikan === "order tidak dikenal");
  cek("webhook nominal salah diabaikan", (await (await wh({ order_id: orderId, amount: 1 })).json()).diabaikan === "nominal tidak cocok");
  cek("belum aktif setelah nominal salah", (await S.k.get(`/bayar/${orderId}`)).teks.includes("menunggu pembayaran"));
  cek("webhook completed aktif", (await (await wh({ order_id: orderId, amount: "25000" })).json()).ok === true);
  cek("halaman bayar lunas", (await S.k.get(`/bayar/${orderId}`)).teks.includes("Pembayaran berhasil"));
  cek("webhook ulang idempoten", (await (await wh({ order_id: orderId, amount: 25000 })).json()).ulang === true);
  const sampai1 = (await S.k.get("/akun")).teks.match(/Aktif sampai ([^(]+)\(/)?.[1];
  cek("akun menampilkan masa aktif", !!sampai1, sampai1);

  // perpanjang: masa aktif bertambah dari akhir masa lama, bukan dari sekarang
  tiruan(() => new Response(JSON.stringify({ data: { payment_id: "pay_2", payment_link_url: "https://pay.sumopod.uji/def" } }), { status: 200 }));
  panggilan = [];
  await S.k.post("/langganan/dasar");
  const order2 = JSON.parse(panggilan[0].o.body).order_id;
  await wh({ order_id: order2, amount: 25000 });
  const sampai2 = (await S.k.get("/akun")).teks.match(/Aktif sampai ([^(]+)\(/)?.[1];
  cek("perpanjang menambah 30 hari lagi", sampai1 !== sampai2, `${sampai1} -> ${sampai2}`);

  // gagal dan kedaluwarsa
  tiruan(() => new Response(JSON.stringify({ data: { payment_id: "pay_3", payment_link_url: "https://pay.sumopod.uji/ghi" } }), { status: 200 }));
  panggilan = [];
  await S.k.post("/langganan/dasar");
  const order3 = JSON.parse(panggilan[0].o.body).order_id;
  await wh({ order_id: order3 }, env.WEBHOOK_TOKEN, "payment.expired");
  cek("webhook expired", (await S.k.get(`/bayar/${order3}`)).teks.includes("kedaluwarsa"));
  const rt = await wh({}, env.WEBHOOK_TOKEN, "payment.test");
  cek("webhook payment.test dibalas 200", rt.status === 200, rt.status);
  const rt2 = await wh({}, "salah", "payment.test");
  cek("webhook payment.test token salah ditolak", rt2.status === 401, rt2.status);
  await wh({ order_id: order3, amount: 25000 });
  cek("expired lalu completed tetap bisa aktif (nominal cocok)", (await S.k.get(`/bayar/${order3}`)).teks.includes("Pembayaran berhasil"));

  // kegagalan SumoPod
  const H = await daftarAkun("h@uji.id"); H.k.env = envLive;
  tiruan(() => new Response("{}", { status: 500 }));
  cek("SumoPod 500 -> 502", (await H.k.post("/langganan/dasar")).status === 502);
  tiruan(() => new Response(JSON.stringify({ data: { payment_link_url: "http://tidak-aman.example/x" } }), { status: 200 }));
  cek("link non-https ditolak", (await H.k.post("/langganan/dasar")).status === 502);
  tiruan(() => { throw new Error("jaringan putus"); });
  cek("jaringan putus -> 502", (await H.k.post("/langganan/dasar")).status === 502);
  globalThis.fetch = asli;
  cek("tanpa kunci SumoPod -> 503", (await new Klien({ ...envLive, SUMOPOD_API_KEY: "" }).post("/langganan/dasar").then(async () => { const k = new Klien({ ...envLive, SUMOPOD_API_KEY: "" }); await k.post("/masuk", { email: "h@uji.id", sandi: "rahasia-panjang" }); return k.post("/langganan/dasar"); })).status === 503);
  cek("live tanpa SUMOPOD_BASE -> 503", await (async () => { const k = new Klien({ ...env, MODE: "live", SUMOPOD_BASE: "" }); await k.post("/masuk", { email: "h@uji.id", sandi: "rahasia-panjang" }); return (await k.post("/langganan/dasar")).status === 503; })());
  cek("order milik orang lain tidak terlihat", (await H.k.get(`/bayar/${orderId}`)).status === 404);
}

console.log(`\n${lolos} lolos, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
