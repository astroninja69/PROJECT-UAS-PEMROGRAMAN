// Akun, sesi, dan pembatas percobaan masuk.
import { halaman, esc } from "./ui.js";

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const acak = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const sekarang = () => Math.floor(Date.now() / 1000);
const BATAS_GAGAL = 8;
const JENDELA = 15 * 60;

async function pbkdf2(kata, garam) {
  const kunci = await crypto.subtle.importKey("raw", enc.encode(kata), "PBKDF2", false, ["deriveBits"]);
  const bit = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(garam), iterations: 100000 }, kunci, 256);
  return hex(bit);
}

const sha256 = async (t) => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));

export async function sama(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let beda = 0;
  for (let i = 0; i < x.length; i++) beda |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return beda === 0;
}

function cookie(req, nama) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${nama}=([^;]+)`));
  return m ? m[1] : null;
}

const atribut = (url, umur) => `HttpOnly; SameSite=Lax; Path=/; Max-Age=${umur}${url.protocol === "https:" ? "; Secure" : ""}`;
export const alih = (ke, headers = {}) => new Response(null, { status: 303, headers: { location: ke, ...headers } });

export async function formData(req) {
  const f = await req.formData();
  return Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)]));
}

export async function penggunaDariSesi(req, env) {
  const token = cookie(req, "sesi");
  if (!token) return null;
  return (await env.DB.prepare(
    "SELECT u.id, u.email, u.garam, u.sandi_hash FROM sesi s JOIN pengguna u ON u.id = s.user_id WHERE s.token_hash = ? AND s.kedaluwarsa > ?"
  ).bind(await sha256(token), sekarang()).first()) || null;
}

async function mulaiSesi(env, url, userId) {
  const token = acak(32);
  const umur = 60 * 60 * 24 * 7;
  await env.DB.prepare("INSERT INTO sesi (token_hash, user_id, kedaluwarsa) VALUES (?, ?, ?)").bind(await sha256(token), userId, sekarang() + umur).run();
  return `sesi=${token}; ${atribut(url, umur)}`;
}

export async function terkunci(env, kunci) {
  const r = await env.DB.prepare("SELECT jumlah, mulai FROM percobaan WHERE kunci = ?").bind(kunci).first();
  return !!r && sekarang() - r.mulai < JENDELA && r.jumlah >= BATAS_GAGAL;
}

export async function catatGagal(env, kunci) {
  await env.DB.prepare(
    `INSERT INTO percobaan (kunci, jumlah, mulai) VALUES (?1, 1, ?2)
     ON CONFLICT(kunci) DO UPDATE SET
       jumlah = CASE WHEN ?2 - mulai >= ?3 THEN 1 ELSE jumlah + 1 END,
       mulai = CASE WHEN ?2 - mulai >= ?3 THEN ?2 ELSE mulai END`
  ).bind(kunci, sekarang(), JENDELA).run();
}

const formAkun = (aksi, tombol, galat = "") => `<div class="kartu sempit"><h1>${tombol}</h1>${galat ? `<p class="galat">${esc(galat)}</p>` : ""}
<form method="post" action="${aksi}">
<label>Email<input name="email" type="email" required autocomplete="email"></label>
<label>Kata sandi<input name="sandi" type="password" minlength="8" required autocomplete="${aksi === "/daftar" ? "new-password" : "current-password"}"></label>
<button>${tombol}</button></form>
<p class="kecil">${aksi === "/daftar" ? 'Sudah punya akun? <a href="/masuk">Masuk</a>' : 'Belum punya akun? <a href="/daftar">Daftar</a>'}</p></div>`;

export async function daftar(req, env, url) {
  const tampil = (galat, status) => halaman("Daftar", formAkun("/daftar", "Daftar", galat), { status });
  if (req.method === "GET") return tampil();
  const { email = "", sandi = "" } = await formData(req);
  const e = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || sandi.length < 8 || sandi.length > 200) return tampil("Email atau kata sandi tidak valid (minimal 8 karakter).", 400);
  if (await env.DB.prepare("SELECT 1 FROM pengguna WHERE email = ?").bind(e).first()) return tampil("Email sudah terdaftar.", 409);
  const garam = acak(16);
  const r = await env.DB.prepare("INSERT INTO pengguna (email, garam, sandi_hash, dibuat) VALUES (?, ?, ?, ?)").bind(e, garam, await pbkdf2(sandi, garam), sekarang()).run();
  return alih("/app", { "set-cookie": await mulaiSesi(env, url, r.meta.last_row_id) });
}

export async function masuk(req, env, url) {
  const tampil = (galat, status) => halaman("Masuk", formAkun("/masuk", "Masuk", galat), { status });
  if (req.method === "GET") return tampil();
  const { email = "", sandi = "" } = await formData(req);
  const e = email.trim().toLowerCase();
  if (await terkunci(env, `masuk:${e}`)) return tampil("Terlalu banyak percobaan. Coba lagi dalam 15 menit.", 429);
  const u = await env.DB.prepare("SELECT id, garam, sandi_hash FROM pengguna WHERE email = ?").bind(e).first();
  const hash = await pbkdf2(sandi, u ? u.garam : "garam-palsu");
  if (!u || !(await sama(hash, u.sandi_hash))) {
    await catatGagal(env, `masuk:${e}`);
    return tampil("Email atau kata sandi salah.", 401);
  }
  await env.DB.prepare("DELETE FROM percobaan WHERE kunci = ?").bind(`masuk:${e}`).run();
  return alih("/app", { "set-cookie": await mulaiSesi(env, url, u.id) });
}

export async function keluar(req, env, url) {
  const token = cookie(req, "sesi");
  if (token) await env.DB.prepare("DELETE FROM sesi WHERE token_hash = ?").bind(await sha256(token)).run();
  return alih("/", { "set-cookie": `sesi=; ${atribut(url, 0)}` });
}

// Hapus akun beserta seluruh datanya; wajib kata sandi.
export async function hapusAkun(req, env, url, u) {
  const { sandi = "" } = await formData(req);
  if (await terkunci(env, `hapus:${u.id}`)) return alih("/akun?galat=kunci");
  if (!(await sama(await pbkdf2(sandi, u.garam), u.sandi_hash))) {
    await catatGagal(env, `hapus:${u.id}`);
    return alih("/akun?galat=sandi");
  }
  const hapus = (t, k = "user_id") => env.DB.prepare(`DELETE FROM ${t} WHERE ${k} = ?`).bind(u.id);
  await env.DB.batch([hapus("tagihan"), hapus("kamar"), hapus("kos"), hapus("pembayaran"), hapus("langganan"), hapus("sesi"), hapus("pengguna", "id")]);
  return alih("/", { "set-cookie": `sesi=; ${atribut(url, 0)}` });
}
