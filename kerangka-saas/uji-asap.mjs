// Uji asap lokal. Jalankan: terminal 1 `npm run dev`, terminal 2 `npm run uji`.
// Syarat: .dev.vars berisi MODE=simulasi dan WEBHOOK_TOKEN. Tidak memanggil SumoPod.
import { readFileSync } from "node:fs";

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const vars = Object.fromEntries(
  readFileSync(new URL("./.dev.vars", import.meta.url), "utf8")
    .split(/\r?\n/).filter((l) => l && !l.startsWith("#") && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])
);
const TOKEN = vars.WEBHOOK_TOKEN;
if (vars.MODE !== "simulasi" || !TOKEN) throw new Error("Atur MODE=simulasi dan WEBHOOK_TOKEN di .dev.vars");

let gagal = 0;
const cek = (nama, ok, info = "") => { console.log(`${ok ? "LOLOS" : "GAGAL"}  ${nama}${ok ? "" : "  " + info}`); if (!ok) gagal++; };
const req = (path, o = {}) => fetch(BASE + path, { redirect: "manual", ...o, headers: { origin: BASE, ...(o.headers || {}) } });
const form = (d) => ({ method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(d) });
const email = `uji${Date.now()}@contoh.test`;
const sandi = "sandi-uji-12345";

let r = await req("/sehat");
cek("sehat", r.status === 200);

r = await req("/daftar", { ...form({ email, sandi }), headers: { "content-type": "application/x-www-form-urlencoded", origin: "https://jahat.example" } });
cek("daftar dari asal lain ditolak", r.status === 403, r.status);

r = await req("/daftar", form({ email, sandi: "pendek" }));
cek("sandi pendek ditolak", r.status === 400, r.status);

r = await req("/daftar", form({ email, sandi }));
const sesi = (r.headers.getSetCookie().find((c) => c.startsWith("sesi=")) || "").split(";")[0];
cek("daftar berhasil dan membuat sesi", r.status === 303 && sesi.length > 10, r.status);
const C = { cookie: sesi };

r = await req("/daftar", form({ email, sandi }));
cek("email ganda ditolak", r.status === 409, r.status);

let t = await (await req("/app", { headers: C })).text();
cek("dasbor menampilkan email dan belum aktif", t.includes(email) && t.includes("belum aktif"));
r = await req("/app");
cek("dasbor tanpa sesi dialihkan", r.status === 303);

r = await req("/langganan/dasar", { method: "POST", headers: C });
cek("buat langganan (simulasi)", r.status === 303, r.status);
r = await req("/langganan/tidakada", { method: "POST", headers: C });
cek("paket tak dikenal ditolak", r.status === 404, r.status);
t = await (await req("/app", { headers: C })).text();
const order = (t.match(/ord_[0-9a-f]{20}/) || [])[0];
cek("pembayaran menunggu tercatat", !!order && t.includes("menunggu"));

const hook = (body, token) => req("/webhook/sumopod", { method: "POST", headers: { "content-type": "application/json", ...(token === null ? {} : { "X-Webhook-Token": token }) }, body: JSON.stringify(body) });
r = await hook({ event: "payment.completed", data: { order_id: order, amount: 25000 } }, "token-salah");
cek("webhook token salah ditolak", r.status === 401, r.status);
r = await hook({ event: "payment.completed", data: { order_id: order, amount: 25000 } }, null);
cek("webhook tanpa token ditolak", r.status === 401, r.status);
r = await hook({ event: "payment.completed", data: { order_id: order, amount: 1 } }, TOKEN);
cek("nominal tidak cocok diabaikan", (await r.json()).diabaikan === "nominal tidak cocok");
t = await (await req("/app", { headers: C })).text();
cek("masih belum aktif setelah nominal salah", t.includes("belum aktif"));

r = await hook({ event: "payment.completed", data: { order_id: order, amount: 25000 } }, TOKEN);
cek("webhook sah mengaktifkan langganan", (await r.json()).ok === true);
t = await (await req("/app", { headers: C })).text();
const aktif1 = (t.match(/aktif sampai [^<]+/) || [])[0];
cek("langganan aktif", !!aktif1 && t.includes("lunas"));
r = await hook({ event: "payment.completed", data: { order_id: order, amount: 25000 } }, TOKEN);
cek("webhook ulang tidak memperpanjang lagi", (await r.json()).ulang === true);
t = await (await req("/app", { headers: C })).text();
cek("masa aktif tidak berubah", (t.match(/aktif sampai [^<]+/) || [])[0] === aktif1);

r = await req("/keluar", { method: "POST", headers: C });
cek("keluar", r.status === 303);
r = await req("/app", { headers: C });
cek("sesi lama tidak berlaku setelah keluar", r.status === 303);

r = await req("/masuk", form({ email, sandi: "sandi-salah-1234" }));
cek("masuk dengan sandi salah ditolak", r.status === 401, r.status);
r = await req("/masuk", form({ email, sandi }));
cek("masuk berhasil", r.status === 303 && r.headers.getSetCookie().some((c) => c.startsWith("sesi=")));

console.log(gagal ? `\n${gagal} uji GAGAL` : "\nSemua uji lolos");
process.exit(gagal ? 1 : 0);
