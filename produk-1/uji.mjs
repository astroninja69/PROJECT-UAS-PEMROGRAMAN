// Uji alur lokal. Terminal 1: npm run dev. Terminal 2: npm run uji.
// Syarat: .dev.vars berisi MODE (simulasi atau manual), WEBHOOK_TOKEN, dan ADMIN_TOKEN. Jalankan dua kali, sekali per MODE. Tidak memanggil SumoPod.
import { readFileSync } from "node:fs";

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const vars = Object.fromEntries(
  readFileSync(new URL("./.dev.vars", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
);
if (!["simulasi", "manual"].includes(vars.MODE) || !vars.WEBHOOK_TOKEN || !vars.ADMIN_TOKEN) throw new Error("Atur MODE (simulasi atau manual), WEBHOOK_TOKEN, dan ADMIN_TOKEN di .dev.vars");

let gagal = 0, lolos = 0;
const cek = (nama, ok, info = "") => { console.log(`${ok ? "LOLOS" : "GAGAL"}  ${nama}${ok ? "" : "  " + info}`); ok ? lolos++ : gagal++; };

function klien() {
  let sesi = "";
  return async (path, data, headers = {}) => {
    const r = await fetch(BASE + path, {
      redirect: "manual",
      method: data ? "POST" : "GET",
      headers: { origin: BASE, cookie: sesi, ...(data ? { "content-type": "application/x-www-form-urlencoded" } : {}), ...headers },
      body: data ? new URLSearchParams(data) : undefined,
    });
    const c = r.headers.getSetCookie().find((x) => x.startsWith("sesi="));
    if (c) sesi = c.split(";")[0];
    r.teks = await r.text();
    return r;
  };
}

const sandi = "sandi-uji-12345";
const email = `uji${Date.now()}@contoh.test`;
const a = klien(), b = klien();
const kamar = (n, extra = {}) => ({ nama: `Kamar ${n}`, penyewa: `Penyewa ${n}`, hp: "081200000000", sewa: "750000", tgl_tempo: "1", ...extra });
const periode = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);

let r = await a("/sehat");
cek("sehat", r.status === 200);
cek("dasbor tanpa sesi dialihkan", (await a("/app")).status === 303);
cek("daftar dari situs lain ditolak", (await a("/daftar", { email, sandi }, { origin: "https://jahat.example" })).status === 403);
cek("sandi pendek ditolak", (await a("/daftar", { email, sandi: "pendek" })).status === 400);
cek("daftar", (await a("/daftar", { email, sandi })).status === 303);
cek("email ganda ditolak", (await b("/daftar", { email, sandi })).status === 409);

const kosA = (await a("/kos", { nama: "Kos Melati" })).headers.get("location");
const kosB = (await a("/kos", { nama: "Kos Mawar" })).headers.get("location");
cek("dua kos dibuat", /^\/kos\/\d+$/.test(kosA) && /^\/kos\/\d+$/.test(kosB) && kosA !== kosB);
const idA = kosA.split("/")[2], idB = kosB.split("/")[2];
cek("nama kos kosong ditolak", (await a("/kos", { nama: " " })).headers.get("location") === "/kos?galat=isi");
for (const n of [1, 2]) await a(`${kosA}/kamar`, kamar(n));
await a(`${kosB}/kamar`, kamar(3, { sewa: "1000000" }));
r = await a(kosA);
cek("kamar masuk ke kos yang benar", r.teks.includes("Kos Melati · 2 kamar") && !r.teks.includes("Kamar 3 ·") && !r.teks.includes("<b>Kamar 3</b>"));
r = await a(`${kosB}/kamar`, kamar(4));
cek("batas gratis 3 kamar dihitung lintas kos", r.headers.get("location") === `${kosB}?galat=batas`);
r = await a(`${kosA}/kamar`, kamar(9, { sewa: "-5" }));
cek("sewa tidak sah ditolak", r.headers.get("location") === `${kosA}?galat=isi`);

await a("/tagihan/buat", { periode });
await a("/tagihan/buat", { periode });
r = await a(`/app?periode=${periode}`);
const ids = [...r.teks.matchAll(/action="\/tagihan\/(\d+)\/lunas"/g)].map((m) => m[1]);
cek("tagihan dibuat sekali saja (3 buah)", ids.length === 3, ids.length);
cek("total belum dibayar Rp2.500.000", r.teks.includes("Rp2.500.000"));
r = await a(`/app?periode=${periode}&kos=${idB}`);
cek("saring per kos", r.teks.includes("Kamar 3") && !r.teks.includes("Kamar 1</b>") && r.teks.includes("Rp1.000.000"));
r = await a(`/app?periode=${periode}`);
cek("tautan WhatsApp memakai 62", r.teks.includes("https://wa.me/6281200000000?text="));
cek("periode jauh ke depan ditolak", (await a("/tagihan/buat", { periode: "2099-01" })).status === 400);

await a(`/tagihan/${ids[0]}/lunas`, {});
r = await a(`/app?periode=${periode}`);
cek("tandai lunas", r.teks.includes("Batalkan lunas") && r.teks.includes("Batalkan lunas"));

await b("/daftar", { email: "b" + email, sandi });
cek("pengguna lain tidak bisa melunasi", (await b(`/tagihan/${ids[1]}/lunas`, {})).status === 404);
r = await b(`/app?periode=${periode}`);
cek("pengguna lain tidak melihat data", !r.teks.includes("Penyewa 1"));
const kid = (await a(kosA)).teks.match(/action="\/kamar\/(\d+)"/)[1];
cek("pengguna lain tidak bisa membuka kos", (await b(kosA)).status === 404);
cek("pengguna lain tidak bisa menambah kamar ke kos orang", (await b(`${kosA}/kamar`, kamar("Y"))).status === 404);
await b(`/kamar/${kid}/hapus`, {});
await b(`/kamar/${kid}`, kamar("X"));
await b(kosA, { nama: "Dibajak" });
await b(`${kosA}/hapus`, {});
r = await a(kosA);
cek("pengguna lain tidak bisa ubah atau hapus", r.teks.includes("Kos Melati · 2 kamar") && !r.teks.includes("Kamar X") && !r.teks.includes("Dibajak"));

// Pembayaran QRIS manual: halaman bayar, timer, refresh, cek, admin.
const bacaNominal = (t) => Number((t.match(/class="nominal">Rp([\d.]+)</)?.[1] ?? "").replaceAll(".", ""));
r = await a("/langganan/dasar", {});
const halA = r.headers.get("location") ?? "";
cek("langganan mengarah ke halaman bayar", /^\/bayar\/ord_[0-9a-f]{20}$/.test(halA), halA);
const order = halA.split("/")[2];
r = await a(halA);
const nomA = bacaNominal(r.teks), sisaA = Number(r.teks.match(/data-sisa="(\d+)"/)?.[1]);
cek("QR dan nominal berkode unik tampil", r.teks.includes('src="/qris.jpg"') && nomA > 25000 && nomA < 25000 + 100, nomA);
cek("timer 10 menit", sisaA >= 595 && sisaA <= 600 && r.teks.includes(`animation-delay:${sisaA}s`), sisaA);
cek("skrip hanya lewat nonce", /script-src 'nonce-[0-9a-f]{32}'/.test(r.headers.get("content-security-policy") ?? "") && /<script nonce="[0-9a-f]{32}">/.test(r.teks));
cek("pengguna lain tidak bisa membuka tagihan", (await b(halA)).status === 404);
cek("tagihan aktif dipakai ulang", (await a("/langganan/dasar", {})).headers.get("location") === halA);
const hook = (amount, token, id = order) => fetch(BASE + "/webhook/sumopod", { method: "POST", headers: { "content-type": "application/json", "X-Webhook-Token": token }, body: JSON.stringify({ event: "payment.completed", data: { order_id: id, amount } }) });
cek("webhook token salah ditolak", (await hook(25000, "salah")).status === 401);
await hook(1, vars.WEBHOOK_TOKEN);
cek("nominal salah tidak mengaktifkan", !(await a("/akun")).teks.includes("Aktif sampai"));
r = await a(`${halA}/perbarui`, {});
const halB = r.headers.get("location") ?? "";
cek("refresh QR membuat tagihan baru", halB !== halA && /^\/bayar\/ord_[0-9a-f]{20}$/.test(halB), halB);
r = await a(halA);
cek("tagihan lama: waktu habis, QR hilang, ada tombol refresh", r.teks.includes("Waktu habis") && !r.teks.includes('src="/qris.jpg"') && r.teks.includes(`${halA}/perbarui`) && !r.teks.includes('id="sisa"'));
const orderB = halB.split("/")[2];
const nomB = bacaNominal((await a(halB)).teks);
await a(`${halB}/cek`, {});
r = await a(halB);
if (vars.MODE === "simulasi") {
  cek("simulasi: cek pembayaran langsung berhasil", r.teks.includes("Pembayaran berhasil") && r.teks.includes("SIMULASI"));
} else {
  cek("cek pembayaran: tercatat tapi belum aktif", r.teks.includes("Pembayaran tercatat") && !(await a("/akun")).teks.includes("Aktif sampai"));
  const adm = klien();
  cek("admin menolak token salah", (await adm("/admin/pembayaran", { token: "salah" })).status === 401);
  r = await adm("/admin/pembayaran", { token: vars.ADMIN_TOKEN });
  cek("admin melihat tagihan menunggu konfirmasi", r.status === 200 && r.teks.includes(orderB) && r.teks.includes("menunggu konfirmasi"));
  r = await adm("/admin/pembayaran", { token: vars.ADMIN_TOKEN, aksi: "konfirmasi", order_id: orderB });
  cek("admin mengonfirmasi", r.teks.includes("dikonfirmasi"));
  cek("konfirmasi ganda ditolak", (await adm("/admin/pembayaran", { token: vars.ADMIN_TOKEN, aksi: "konfirmasi", order_id: orderB })).teks.includes("sudah lunas"));
  cek("halaman bayar berhasil setelah dikonfirmasi", (await a(halB)).teks.includes("Pembayaran berhasil"));
}
r = await a("/akun");
cek("langganan aktif dan ada tombol batalkan", r.teks.includes("Aktif sampai") && r.teks.includes("Batalkan langganan"));
cek("webhook ganda tidak memperpanjang", (await (await hook(nomB, vars.WEBHOOK_TOKEN, orderB)).json()).ulang === true);
await a(`${kosA}/kamar`, kamar("<b>4", { penyewa: '"><img src=x>' }));
r = await a(kosA);
cek("berlangganan boleh lebih dari 3 kamar", r.teks.includes("Kos Melati · 3 kamar"));
cek("isian di-escape", r.teks.includes("&lt;b&gt;4") && !r.teks.includes("<img src=x>"));
r = await a("/langganan/batal");
cek("halaman konfirmasi batal", r.status === 200 && r.teks.includes("Ya, batalkan langganan"));
r = await a("/langganan/batal", {});
cek("batalkan langganan", r.headers.get("location") === "/akun?batal=1");
r = await a("/akun?batal=1");
cek("setelah batal kembali ke paket gratis", !r.teks.includes("Aktif sampai") && r.teks.includes("Langganan dibatalkan") && r.teks.includes("Paket gratis"));
cek("fitur berbayar nonaktif setelah batal", ((await a(`${kosA}/kamar`, kamar("5"))).headers.get("location") ?? "").includes("galat=batas"));
cek("batal saat tidak berlangganan dialihkan", (await a("/langganan/batal")).status === 303);


await a(`/kamar/${kid}/hapus`, {});
cek("hapus kamar", (await a(kosA)).teks.includes("Kos Melati · 2 kamar"));
await a(`${kosA}/hapus`, {});
r = await a(`/app?periode=${periode}`);
cek("hapus kos menghapus kamar dan tagihannya", !r.teks.includes("Penyewa 2") && r.teks.includes("Kamar 3") && (await a(kosA)).status === 404);

r = await a("/akun/hapus", { sandi: "salah-sandi-123" });
cek("hapus akun dengan sandi salah ditolak", r.headers.get("location") === "/akun?galat=sandi");
r = await a("/akun/hapus", { sandi });
cek("hapus akun", r.headers.get("location") === "/");
cek("sesi mati setelah akun dihapus", (await a("/app")).status === 303);
cek("akun yang dihapus tidak bisa masuk", (await a("/masuk", { email, sandi })).status === 401);

for (let i = 0; i < 8; i++) await a("/masuk", { email: "b" + email, sandi: "salah-sandi-123" });
cek("dibatasi setelah 8 gagal", (await a("/masuk", { email: "b" + email, sandi })).status === 429);

console.log(`\n${lolos} lolos, ${gagal} gagal`);
process.exit(gagal ? 1 : 0);
