// Uji alur lokal. Terminal 1: npm run dev. Terminal 2: npm run uji (BASE=http://127.0.0.1:PORT bila port lain).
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
      redirect: "manual", method: data ? "POST" : "GET",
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
const hari = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const bulan = hari.slice(0, 7);
const catat = (extra = {}) => ({ tanggal: hari, aplikasi: "Gojek", jumlah_order: "10", jam: "8", km: "60", kotor: "300000", potongan: "60000", bensin: "30000", makan: "20000", lain: "10000", ...extra });

cek("sehat", (await a("/sehat")).status === 200);
cek("ringkasan tanpa sesi dialihkan", (await a("/app")).status === 303);
cek("daftar dari situs lain ditolak", (await a("/daftar", { email, sandi }, { origin: "https://jahat.example" })).status === 403);
cek("sandi pendek ditolak", (await a("/daftar", { email, sandi: "pendek" })).status === 400);
cek("daftar", (await a("/daftar", { email, sandi })).status === 303);
cek("email ganda ditolak", (await b("/daftar", { email, sandi })).status === 409);
cek("akun baru melihat panduan awal", (await a("/app")).teks.includes("Catat narik pertama"));

let r = await a("/catat", catat());
cek("catat narik", r.headers.get("location") === `/riwayat?bulan=${bulan}`);
for (const [nama, salah] of [["tanggal masa depan", { tanggal: "2099-01-01" }], ["aplikasi tidak dikenal", { aplikasi: "<script>" }], ["angka negatif", { kotor: "-1" }], ["angka bukan angka", { bensin: "abc" }], ["order desimal", { jumlah_order: "1.5" }], ["jam lebih dari 24", { jam: "30" }], ["tanggal ngawur", { tanggal: "2026-02-31" }]]) {
  cek(`ditolak: ${nama}`, (await a("/catat", catat(salah))).headers.get("location") === "/catat?galat=1");
}
await a("/catat", catat({ aplikasi: "Grab", jumlah_order: "5", jam: "4", kotor: "150000", potongan: "40000", bensin: "10000", makan: "0", lain: "0" }));

// Hitungan: kotor 450.000, potongan 100.000, operasional 70.000 → 280.000 sebelum cadangan
r = await a(`/app?bulan=${bulan}`);
cek("bersih tanpa cadangan Rp280.000", r.teks.includes("Rp280.000"));
cek("bersih per jam Rp23.333", r.teks.includes("Rp23.333"));
cek("tabel per aplikasi memuat Gojek dan Grab", r.teks.includes("Gojek") && r.teks.includes("Grab"));
cek("diagram donat ada", r.teks.includes("<circle") && r.teks.includes("jadi bersih"));
cek("grafik 6 bulan dikunci di paket gratis", r.teks.includes("ada di paket Pro"));

r = await a("/pengaturan", { target: "5000000", cadangan: "20000" });
r = await a(`/app?bulan=${bulan}`);
cek("cadangan dipotong sekali per hari (Rp260.000)", r.teks.includes("Rp260.000"));
cek("progres target tampil", r.teks.includes("dari target Rp5.000.000"));
cek("pengaturan tidak sah ditolak", (await a("/pengaturan", { target: "-5", cadangan: "0" })).headers.get("location") === "/akun?galat=isi");

r = await a(`/riwayat?bulan=${bulan}`);
const ids = [...r.teks.matchAll(/action="\/catatan\/(\d+)"/g)].map((m) => m[1]);
cek("riwayat memuat 2 catatan", ids.length === 2, ids.length);
await a(`/catatan/${ids[0]}`, catat({ kotor: "400000" }));
r = await a(`/app?bulan=${bulan}`);
cek("ubah catatan: bersih jadi Rp440.000", r.teks.includes("Rp440.000"));

await b("/daftar", { email: "b" + email, sandi });
cek("pengguna lain tidak melihat data", !(await b(`/riwayat?bulan=${bulan}`)).teks.includes("Gojek"));
cek("pengguna lain tidak bisa mengubah", (await b(`/catatan/${ids[0]}`, catat({ kotor: "1" }))).status === 404);
await b(`/catatan/${ids[0]}/hapus`, {});
cek("pengguna lain tidak bisa menghapus", (await a(`/riwayat?bulan=${bulan}`)).teks.match(/action="\/catatan\/\d+"/g).length === 2);
cek("ekspor CSV dikunci di paket gratis", (await a(`/ekspor.csv?bulan=${bulan}`)).status === 303);

// Pembayaran QRIS manual: halaman bayar, timer, refresh, cek, admin.
const bacaNominal = (t) => Number((t.match(/class="nominal">Rp([\d.]+)</)?.[1] ?? "").replaceAll(".", ""));
r = await a("/langganan/pro", {});
const halA = r.headers.get("location") ?? "";
cek("langganan mengarah ke halaman bayar", /^\/bayar\/ord_[0-9a-f]{20}$/.test(halA), halA);
const order = halA.split("/")[2];
r = await a(halA);
const nomA = bacaNominal(r.teks), sisaA = Number(r.teks.match(/data-sisa="(\d+)"/)?.[1]);
cek("QR dan nominal berkode unik tampil", r.teks.includes('src="/qris.jpg"') && nomA > 15000 && nomA < 15000 + 100, nomA);
cek("timer 10 menit", sisaA >= 595 && sisaA <= 600 && r.teks.includes(`animation-delay:${sisaA}s`), sisaA);
cek("skrip hanya lewat nonce", /script-src 'nonce-[0-9a-f]{32}'/.test(r.headers.get("content-security-policy") ?? "") && /<script nonce="[0-9a-f]{32}">/.test(r.teks));
cek("pengguna lain tidak bisa membuka tagihan", (await b(halA)).status === 404);
cek("tagihan aktif dipakai ulang", (await a("/langganan/pro", {})).headers.get("location") === halA);
const hook = (amount, token, id = order) => fetch(BASE + "/webhook/sumopod", { method: "POST", headers: { "content-type": "application/json", "X-Webhook-Token": token }, body: JSON.stringify({ event: "payment.completed", data: { order_id: id, amount } }) });
cek("webhook token salah ditolak", (await hook(15000, "salah")).status === 401);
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
r = await a(`/ekspor.csv?bulan=${bulan}`);
cek("ekspor CSV untuk Pro", r.status === 200 && r.headers.get("content-type").startsWith("text/csv") && r.teks.split("\n")[0].startsWith("tanggal,aplikasi") && r.teks.split("\n").length === 4, r.status);
r = await a(`/app?bulan=${bulan}`);
cek("grafik 6 bulan terbuka untuk Pro", r.teks.includes("6 bulan terakhir") && !r.teks.includes("ada di paket Pro"));

r = await a("/langganan/batal");
cek("halaman konfirmasi batal", r.status === 200 && r.teks.includes("Ya, batalkan langganan"));
r = await a("/langganan/batal", {});
cek("batalkan langganan", r.headers.get("location") === "/akun?batal=1");
r = await a("/akun?batal=1");
cek("setelah batal kembali ke paket gratis", !r.teks.includes("Aktif sampai") && r.teks.includes("Langganan dibatalkan") && r.teks.includes("Belum aktif"));
cek("fitur Pro nonaktif setelah batal", (await a(`/ekspor.csv?bulan=${bulan}`)).status === 303);
cek("batal saat tidak berlangganan dialihkan", (await a("/langganan/batal")).status === 303);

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
