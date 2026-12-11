// Uji alur lokal. Terminal 1: npm run dev. Terminal 2: npm run uji.
// Syarat: .dev.vars berisi MODE=simulasi dan WEBHOOK_TOKEN. Tidak memanggil SumoPod.
import { readFileSync } from "node:fs";

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const vars = Object.fromEntries(
  readFileSync(new URL("./.dev.vars", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
);
if (vars.MODE !== "simulasi" || !vars.WEBHOOK_TOKEN) throw new Error("Atur MODE=simulasi dan WEBHOOK_TOKEN di .dev.vars");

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

for (const n of [1, 2, 3]) await a("/kamar", kamar(n));
r = await a("/kamar");
cek("3 kamar tersimpan", r.teks.includes("Kamar (3)") && r.teks.includes("Kamar 3"));
r = await a("/kamar", kamar(4));
cek("kamar ke-4 ditolak di paket gratis", r.headers.get("location") === "/kamar?galat=batas");
r = await a("/kamar", kamar(9, { sewa: "-5" }));
cek("sewa tidak sah ditolak", r.headers.get("location") === "/kamar?galat=isi");

await a("/tagihan/buat", { periode });
await a("/tagihan/buat", { periode });
r = await a(`/app?periode=${periode}`);
const ids = [...r.teks.matchAll(/action="\/tagihan\/(\d+)\/lunas"/g)].map((m) => m[1]);
cek("tagihan dibuat sekali saja (3 buah)", ids.length === 3, ids.length);
cek("total belum dibayar Rp2.250.000", r.teks.includes("Rp2.250.000"));
cek("tautan WhatsApp memakai 62", r.teks.includes("https://wa.me/6281200000000?text="));
cek("periode jauh ke depan ditolak", (await a("/tagihan/buat", { periode: "2099-01" })).status === 400);

await a(`/tagihan/${ids[0]}/lunas`, {});
r = await a(`/app?periode=${periode}`);
cek("tandai lunas", r.teks.includes("Batalkan lunas") && r.teks.includes("Rp1.500.000"));

await b("/daftar", { email: "b" + email, sandi });
cek("pengguna lain tidak bisa melunasi", (await b(`/tagihan/${ids[1]}/lunas`, {})).status === 404);
r = await b(`/app?periode=${periode}`);
cek("pengguna lain tidak melihat data", !r.teks.includes("Penyewa 1"));
const kid = (await a("/kamar")).teks.match(/action="\/kamar\/(\d+)"/)[1];
await b(`/kamar/${kid}/hapus`, {});
await b(`/kamar/${kid}`, kamar("X"));
r = await a("/kamar");
cek("pengguna lain tidak bisa ubah atau hapus kamar", r.teks.includes("Kamar (3)") && !r.teks.includes("Kamar X"));

await a("/kamar", kamar("<script>", { penyewa: '"><img src=x>' }));
r = await a("/akun");
await a("/langganan/dasar", {});
r = await a("/akun");
const order = r.teks.match(/ord_[0-9a-f]{20}/)?.[0];
cek("pembayaran menunggu tercatat", !!order && r.teks.includes("menunggu"));
const hook = (amount, token) => fetch(BASE + "/webhook/sumopod", { method: "POST", headers: { "content-type": "application/json", "X-Webhook-Token": token }, body: JSON.stringify({ event: "payment.completed", data: { order_id: order, amount } }) });
cek("webhook token salah ditolak", (await hook(25000, "salah")).status === 401);
await hook(1, vars.WEBHOOK_TOKEN);
cek("nominal salah tidak mengaktifkan", (await a("/akun")).teks.includes("Paket gratis"));
await hook(25000, vars.WEBHOOK_TOKEN);
cek("webhook sah mengaktifkan", (await a("/akun")).teks.includes("Aktif sampai"));
await a("/kamar", kamar("<b>4", { penyewa: '"><img src=x>' }));
r = await a("/kamar");
cek("berlangganan boleh lebih dari 3 kamar", r.teks.includes("Kamar (4)"));
cek("isian di-escape", r.teks.includes("&lt;b&gt;4") && !r.teks.includes("<img src=x>"));

await a(`/kamar/${kid}/hapus`, {});
cek("hapus kamar", (await a("/kamar")).teks.includes("Kamar (3)"));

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
