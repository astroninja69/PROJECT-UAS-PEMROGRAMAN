// Kerangka SaaS bersama (Cloudflare Workers + D1). Tanpa dependensi runtime.
// Dibuat dengan bantuan AI; alur pembayaran SumoPod diuji di Sandbox saja.

const PAKET = {
  dasar: { nama: "Dasar", harga: 25000, hari: 30 }, // contoh; ganti per produk
};

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const acak = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const sekarang = () => Math.floor(Date.now() / 1000);

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function halaman(judul, isi, status = 200, headers = {}) {
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px 16px;line-height:1.6;color:#1a1a1a}
input,button{font:inherit;padding:10px;margin:6px 0;width:100%;box-sizing:border-box}button{cursor:pointer}
.catatan{background:#fff4d6;padding:8px 12px;border-radius:6px}.galat{color:#a40000}</style></head>
<body>${isi}</body></html>`;
  return new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "x-content-type-options": "nosniff", "referrer-policy": "same-origin", ...headers },
  });
}

async function pbkdf2(kata, garam) {
  const kunci = await crypto.subtle.importKey("raw", enc.encode(kata), "PBKDF2", false, ["deriveBits"]);
  const bit = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(garam), iterations: 100000 }, kunci, 256);
  return hex(bit);
}

async function sha256(teks) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(teks)));
}

// perbandingan waktu-tetap untuk dua string
async function sama(a, b) {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let beda = 0;
  for (let i = 0; i < x.length; i++) beda |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return beda === 0;
}

function cookie(req, nama) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|; )${nama}=([^;]+)`));
  return m ? m[1] : null;
}

function atributCookie(url, umur) {
  return `HttpOnly; SameSite=Lax; Path=/; Max-Age=${umur}${url.protocol === "https:" ? "; Secure" : ""}`;
}

async function penggunaDariSesi(req, env) {
  const token = cookie(req, "sesi");
  if (!token) return null;
  const baris = await env.DB.prepare(
    "SELECT u.id, u.email FROM sesi s JOIN pengguna u ON u.id = s.user_id WHERE s.token_hash = ? AND s.kedaluwarsa > ?"
  ).bind(await sha256(token), sekarang()).first();
  return baris || null;
}

async function mulaiSesi(env, url, userId) {
  const token = acak(32);
  const umur = 60 * 60 * 24 * 7;
  await env.DB.prepare("INSERT INTO sesi (token_hash, user_id, kedaluwarsa) VALUES (?, ?, ?)").bind(await sha256(token), userId, sekarang() + umur).run();
  return `sesi=${token}; ${atributCookie(url, umur)}`;
}

// tolak permintaan POST dari asal lain (perlindungan CSRF sederhana)
function asalSah(req, url) {
  const o = req.headers.get("origin");
  return !o || o === url.origin;
}

function modeSimulasiBoleh(url, env) {
  return env.MODE === "simulasi" && ["localhost", "127.0.0.1"].includes(url.hostname);
}

async function formData(req) {
  const f = await req.formData();
  return Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v)]));
}

const formAkun = (aksi, tombol, galat = "") =>
  `<h1>${tombol}</h1>${galat ? `<p class="galat">${esc(galat)}</p>` : ""}
<form method="post" action="${aksi}"><input name="email" type="email" placeholder="Email" required autocomplete="email">
<input name="sandi" type="password" placeholder="Kata sandi (minimal 8 karakter)" minlength="8" required autocomplete="${aksi === "/daftar" ? "new-password" : "current-password"}">
<button>${tombol}</button></form><p><a href="/">Beranda</a></p>`;

async function daftar(req, env, url) {
  if (req.method === "GET") return halaman("Daftar", formAkun("/daftar", "Daftar"));
  if (!asalSah(req, url)) return new Response("asal tidak sah", { status: 403 });
  const { email = "", sandi = "" } = await formData(req);
  const e = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) || sandi.length < 8) return halaman("Daftar", formAkun("/daftar", "Daftar", "Email atau kata sandi tidak valid."), 400);
  const garam = acak(16);
  try {
    const r = await env.DB.prepare("INSERT INTO pengguna (email, garam, sandi_hash, dibuat) VALUES (?, ?, ?, ?)").bind(e, garam, await pbkdf2(sandi, garam), sekarang()).run();
    const c = await mulaiSesi(env, url, r.meta.last_row_id);
    return new Response(null, { status: 303, headers: { location: "/app", "set-cookie": c } });
  } catch (err) {
    return halaman("Daftar", formAkun("/daftar", "Daftar", "Email sudah terdaftar."), 409);
  }
}

async function masuk(req, env, url) {
  if (req.method === "GET") return halaman("Masuk", formAkun("/masuk", "Masuk"));
  if (!asalSah(req, url)) return new Response("asal tidak sah", { status: 403 });
  const { email = "", sandi = "" } = await formData(req);
  const u = await env.DB.prepare("SELECT id, garam, sandi_hash FROM pengguna WHERE email = ?").bind(email.trim().toLowerCase()).first();
  const hash = await pbkdf2(sandi, u ? u.garam : "garam-palsu");
  if (!u || !(await sama(hash, u.sandi_hash))) return halaman("Masuk", formAkun("/masuk", "Masuk", "Email atau kata sandi salah."), 401);
  const c = await mulaiSesi(env, url, u.id);
  return new Response(null, { status: 303, headers: { location: "/app", "set-cookie": c } });
}

async function keluar(req, env, url) {
  if (!asalSah(req, url)) return new Response("asal tidak sah", { status: 403 });
  const token = cookie(req, "sesi");
  if (token) await env.DB.prepare("DELETE FROM sesi WHERE token_hash = ?").bind(await sha256(token)).run();
  return new Response(null, { status: 303, headers: { location: "/", "set-cookie": `sesi=; ${atributCookie(url, 0)}` } });
}

async function dasbor(req, env, url) {
  const u = await penggunaDariSesi(req, env);
  if (!u) return new Response(null, { status: 303, headers: { location: "/masuk" } });
  const l = await env.DB.prepare("SELECT paket, sampai FROM langganan WHERE user_id = ?").bind(u.id).first();
  const aktif = l && l.sampai > sekarang();
  const bayar = await env.DB.prepare("SELECT order_id, paket, jumlah, status FROM pembayaran WHERE user_id = ? ORDER BY dibuat DESC LIMIT 5").bind(u.id).all();
  const tombol = Object.entries(PAKET).map(([k, p]) =>
    `<form method="post" action="/langganan/${k}"><button>Berlangganan paket ${esc(p.nama)} (Rp${p.harga.toLocaleString("id-ID")} per ${p.hari} hari)</button></form>`).join("");
  const mode = env.MODE === "simulasi" ? `<p class="catatan">Mode SIMULASI (hanya lokal): tidak ada uang sungguhan.</p>` : env.MODE === "live" ? "" : `<p class="catatan">Mode Sandbox: pembayaran uji.</p>`;
  return halaman("Dasbor", `<h1>Dasbor</h1>${mode}<p>Masuk sebagai ${esc(u.email)}</p>
<p>Langganan: ${aktif ? `aktif sampai ${new Date(l.sampai * 1000).toLocaleDateString("id-ID")}` : "belum aktif"}</p>${tombol}
<h2>Pembayaran terakhir</h2><ul>${bayar.results.map((b) => `<li>${esc(b.order_id)}: ${esc(b.paket)}, Rp${b.jumlah.toLocaleString("id-ID")}, ${esc(b.status)}</li>`).join("") || "<li>Belum ada</li>"}</ul>
<form method="post" action="/keluar"><button>Keluar</button></form>`);
}

async function langganan(req, env, url, kunci) {
  if (req.method !== "POST" || !asalSah(req, url)) return new Response("tidak sah", { status: 403 });
  const u = await penggunaDariSesi(req, env);
  if (!u) return new Response(null, { status: 303, headers: { location: "/masuk" } });
  const paket = PAKET[kunci];
  if (!paket) return new Response("paket tidak ada", { status: 404 });
  const orderId = `ord_${acak(10)}`;
  let link, paymentId = null;
  if (modeSimulasiBoleh(url, env)) {
    link = `${url.origin}/app`;
  } else {
    if (!env.SUMOPOD_API_KEY) return halaman("Pembayaran", `<p class="galat">Kunci SumoPod belum diatur di server.</p><p><a href="/app">Kembali</a></p>`, 503);
    const r = await fetch(`${env.SUMOPOD_BASE}/api/v1/payments`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Api-Key": env.SUMOPOD_API_KEY },
      body: JSON.stringify({ order_id: orderId, amount: paket.harga, currency: "IDR", payment_method_type_code: "QRIS" }),
    });
    const j = await r.json().catch(() => ({}));
    const d = j.data ?? j;
    link = d.payment_link_url;
    paymentId = d.payment_id ?? null;
    if (!r.ok || typeof link !== "string" || !link.startsWith("https://")) return halaman("Pembayaran", `<p class="galat">Pembayaran gagal dibuat. Coba lagi nanti.</p><p><a href="/app">Kembali</a></p>`, 502);
  }
  await env.DB.prepare("INSERT INTO pembayaran (order_id, user_id, paket, jumlah, status, payment_id, link, dibuat) VALUES (?, ?, ?, ?, 'menunggu', ?, ?, ?)")
    .bind(orderId, u.id, kunci, paket.harga, paymentId, link, sekarang()).run();
  return new Response(null, { status: 303, headers: { location: link } });
}

async function webhook(req, env) {
  if (req.method !== "POST") return new Response("metode tidak didukung", { status: 405 });
  const token = req.headers.get("X-Webhook-Token") || "";
  if (!env.WEBHOOK_TOKEN || !(await sama(token, env.WEBHOOK_TOKEN))) return new Response("tidak sah", { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return new Response("badan tidak valid", { status: 400 });
  const peristiwa = body.event ?? body.type ?? "";
  const d = body.data ?? body;
  const p = await env.DB.prepare("SELECT order_id, user_id, paket, jumlah, status FROM pembayaran WHERE order_id = ?").bind(String(d.order_id ?? "")).first();
  if (!p) return Response.json({ diabaikan: "order tidak dikenal" });
  if (peristiwa === "payment.completed") {
    if (Number(d.amount) !== p.jumlah) return Response.json({ diabaikan: "nominal tidak cocok" });
    if (p.status === "lunas") return Response.json({ ok: true, ulang: true });
    const paket = PAKET[p.paket];
    const l = await env.DB.prepare("SELECT sampai FROM langganan WHERE user_id = ?").bind(p.user_id).first();
    const dasar = Math.max(l?.sampai ?? 0, sekarang());
    await env.DB.batch([
      env.DB.prepare("UPDATE pembayaran SET status = 'lunas' WHERE order_id = ?").bind(p.order_id),
      env.DB.prepare("INSERT INTO langganan (user_id, paket, sampai) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET paket = excluded.paket, sampai = excluded.sampai")
        .bind(p.user_id, p.paket, dasar + paket.hari * 86400),
    ]);
    return Response.json({ ok: true });
  }
  if (peristiwa === "payment.failed" || peristiwa === "payment.expired") {
    if (p.status === "menunggu") await env.DB.prepare("UPDATE pembayaran SET status = ? WHERE order_id = ?").bind(peristiwa === "payment.failed" ? "gagal" : "kedaluwarsa", p.order_id).run();
    return Response.json({ ok: true });
  }
  return Response.json({ diabaikan: "peristiwa tidak dikenal" });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const { pathname: p } = url;
    try {
      if (p === "/") return halaman("Beranda", `<h1>Layanan contoh</h1><p>Kerangka SaaS: akun, langganan, pembayaran QRIS.</p><p><a href="/daftar">Daftar</a> · <a href="/masuk">Masuk</a></p>
<p class="catatan">Data yang diambil: email dan riwayat pembayaran, untuk menjalankan layanan. Dilihat oleh Kelompok 4 dan dosen, dihapus paling lambat akhir semester. Pembayaran bisa dikembalikan bila layanan tidak dilanjutkan.</p>`);
      if (p === "/sehat") return Response.json({ ok: true });
      if (p === "/daftar") return daftar(req, env, url);
      if (p === "/masuk") return masuk(req, env, url);
      if (p === "/keluar" && req.method === "POST") return keluar(req, env, url);
      if (p === "/app") return dasbor(req, env, url);
      if (p.startsWith("/langganan/")) return langganan(req, env, url, p.slice("/langganan/".length));
      if (p === "/webhook/sumopod") return webhook(req, env);
      return halaman("Tidak ditemukan", "<h1>Tidak ditemukan</h1>", 404);
    } catch (err) {
      console.error("galat", err && err.message);
      return halaman("Galat", "<h1>Terjadi galat</h1><p>Coba lagi nanti.</p>", 500);
    }
  },
};
