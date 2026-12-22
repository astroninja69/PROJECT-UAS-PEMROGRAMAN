// Akun, sesi, pembatas percobaan masuk.
import { halaman, esc } from "./ui.js";

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const acak = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sekarang = () => Math.floor(Date.now() / 1000);
const BATAS_GAGAL = 8;
const JENDELA = 15 * 60;
const ITERASI = 310000;

async function pbkdf2(kata, garam) {
  const kunci = await crypto.subtle.importKey("raw", enc.encode(kata), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(garam), iterations: ITERASI }, kunci, 256));
}
const sha256 = async (t) => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));

// Perbandingan waktu-tetap lewat hash.
export async function sama(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let beda = 0;
  for (let i = 0; i < x.length; i++) beda |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return beda === 0;
}

const cookie = (req, nama) => (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${nama}=([^;]+)`))?.[1] ?? null;
const aman = (req, url) => url.protocol === "https:" || req.headers.get("x-forwarded-proto") === "https";
const atribut = (c, umur) => `HttpOnly; SameSite=Lax; Path=/; Max-Age=${umur}${aman(c.req, c.url) ? "; Secure" : ""}`;
export const alih = (ke, headers = {}) => new Response(null, { status: 303, headers: { location: ke, ...headers } });

export async function formData(req) {
  const f = await req.formData();
  return Object.fromEntries([...f.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
}

export async function penggunaDariSesi(c) {
  const token = cookie(c.req, "sesi");
  if (!token) return null;
  return await c.db.satu(
    "SELECT u.id, u.email, u.garam, u.sandi_hash FROM sesi s JOIN pengguna u ON u.id = s.user_id WHERE s.token_hash = ? AND s.kedaluwarsa > ?",
    await sha256(token), sekarang()
  );
}

async function mulaiSesi(c, userId) {
  const token = acak(32), umur = 60 * 60 * 24 * 7;
  await c.db.ex("INSERT INTO sesi (token_hash, user_id, kedaluwarsa) VALUES (?, ?, ?)", await sha256(token), userId, sekarang() + umur);
  return `sesi=${token}; ${atribut(c, umur)}`;
}

export async function terkunci(db, kunci) {
  const r = await db.satu("SELECT jumlah, mulai FROM percobaan WHERE kunci = ?", kunci);
  return !!r && sekarang() - r.mulai < JENDELA && r.jumlah >= BATAS_GAGAL;
}
export const catatGagal = (db, kunci) => db.ex(
  `INSERT INTO percobaan (kunci, jumlah, mulai) VALUES (?, 1, ?)
   ON CONFLICT (kunci) DO UPDATE SET
     jumlah = CASE WHEN EXCLUDED.mulai - percobaan.mulai >= ? THEN 1 ELSE percobaan.jumlah + 1 END,
     mulai = CASE WHEN EXCLUDED.mulai - percobaan.mulai >= ? THEN EXCLUDED.mulai ELSE percobaan.mulai END`,
  kunci, sekarang(), JENDELA, JENDELA
);

const formAkun = (aksi, tombol, galat = "") => `<div class="kartu sempit"><h1>${tombol}</h1>${galat ? `<p class="galat">${esc(galat)}</p>` : ""}
<form method="post" action="${aksi}">
<label>Email<input name="email" type="email" required autocomplete="email"></label>
<label>Kata sandi<input name="sandi" type="password" minlength="8" required autocomplete="${aksi === "/daftar" ? "new-password" : "current-password"}"></label>
<button>${tombol}</button></form>
<p class="kecil">${aksi === "/daftar" ? 'Sudah punya akun? <a href="/masuk">Masuk</a>' : 'Belum punya akun? <a href="/daftar">Daftar</a>'}</p></div>`;

export async function daftar(c) {
  const tampil = (galat, status) => halaman("Daftar", formAkun("/daftar", "Daftar", galat), { status });
  if (c.req.method === "GET") return tampil();
  const { email = "", sandi = "" } = await formData(c.req);
  const e = email.trim().toLowerCase();
  if (e.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || sandi.length < 8 || sandi.length > 200) return tampil("Email atau kata sandi tidak valid (minimal 8 karakter).", 400);
  const garam = acak(16);
  const hash = await pbkdf2(sandi, garam);
  const baru = await c.db.satu("INSERT INTO pengguna (email, garam, sandi_hash, dibuat) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id", e, garam, hash, sekarang());
  if (!baru) return tampil("Email sudah terdaftar.", 409);
  return alih("/app", { "set-cookie": await mulaiSesi(c, baru.id) });
}

export async function masuk(c) {
  const tampil = (galat, status) => halaman("Masuk", formAkun("/masuk", "Masuk", galat), { status });
  if (c.req.method === "GET") return tampil();
  const { email = "", sandi = "" } = await formData(c.req);
  const e = email.trim().toLowerCase().slice(0, 200);
  if (await terkunci(c.db, `masuk:${e}`)) return tampil("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
  const u = await c.db.satu("SELECT id, garam, sandi_hash FROM pengguna WHERE email = ?", e);
  const hash = await pbkdf2(sandi.slice(0, 200), u ? u.garam : "garam-palsu");
  if (!u || !(await sama(hash, u.sandi_hash))) {
    await catatGagal(c.db, `masuk:${e}`);
    return tampil("Email atau kata sandi salah.", 401);
  }
  await c.db.ex("DELETE FROM percobaan WHERE kunci = ?", `masuk:${e}`);
  return alih("/app", { "set-cookie": await mulaiSesi(c, u.id) });
}

export async function keluar(c) {
  const token = cookie(c.req, "sesi");
  if (token) await c.db.ex("DELETE FROM sesi WHERE token_hash = ?", await sha256(token));
  return alih("/", { "set-cookie": `sesi=; ${atribut(c, 0)}` });
}

// Hapus akun dan semua datanya (ON DELETE CASCADE); wajib kata sandi.
export async function hapusAkun(c) {
  const { sandi = "" } = await formData(c.req);
  const kunci = `hapus:${c.u.id}`;
  if (await terkunci(c.db, kunci)) return alih("/akun?galat=kunci");
  if (!(await sama(await pbkdf2(sandi.slice(0, 200), c.u.garam), c.u.sandi_hash))) {
    await catatGagal(c.db, kunci);
    return alih("/akun?galat=sandi");
  }
  await c.db.ex("DELETE FROM pengguna WHERE id = ?", c.u.id);
  return alih("/", { "set-cookie": `sesi=; ${atribut(c, 0)}` });
}
