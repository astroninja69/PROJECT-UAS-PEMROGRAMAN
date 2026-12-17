// Langganan. MODE=manual: bayar ke QRIS pengelola (kode unik, timer 10 menit), dikonfirmasi pengelola lewat /admin/pembayaran.
// MODE=sandbox/live: SumoPod (QRIS) + webhook; belum diuji ke SumoPod Sandbox. MODE=simulasi (hanya localhost): "cek pembayaran" langsung berhasil.
import { halaman, esc, rp } from "./ui.js";
import { acak, sama, sekarang, alih, formData, terkunci, catatGagal } from "./akun.js";

export const PAKET = { pro: { nama: "Pro", harga: 15000, hari: 30, fitur: "grafik 6 bulan dan ekspor CSV" } };

const MASA = 600; // detik: umur satu QR
const POLA_ORDER = /^ord_[a-f0-9]{20}$/;
const NAMA_STATUS = { menunggu: "menunggu pembayaran", menunggu_konfirmasi: "menunggu konfirmasi", lunas: "lunas", kedaluwarsa: "kedaluwarsa", gagal: "gagal" };

const modeSimulasiBoleh = (url, env) => env.MODE === "simulasi" && ["localhost", "127.0.0.1"].includes(url.hostname);
const modeManual = (url, env) => env.MODE === "manual" || modeSimulasiBoleh(url, env);
const tgl = (t) => new Date(t * 1000).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" });
const waktu = (t) => new Date(t * 1000).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" });

const CSS_BAYAR = `<style>
.bayar{max-width:460px;margin:12px auto;text-align:center}.bayar img{width:100%;max-width:340px;height:auto;border-radius:12px;border:1px solid var(--garis);background:#fff}
.nominal{font-size:32px;font-weight:800;margin:4px 0}.waktu{margin:8px 0}.waktu b{font-size:24px;font-variant-numeric:tabular-nums}
.langkah{text-align:left;font-size:14px;color:var(--redup);padding-left:20px;margin:8px 0}
.qr,.waktu,.habis{overflow:hidden;animation-duration:0s;animation-timing-function:linear;animation-fill-mode:forwards}
.qr,.waktu{animation-name:hilang}.habis{visibility:hidden;max-height:0;animation-name:muncul}.habis.tampil{visibility:visible;max-height:320px;animation:none}
@keyframes hilang{to{visibility:hidden;max-height:0;margin:0}}@keyframes muncul{to{visibility:visible;max-height:320px}}
.besar-ikon{font-size:46px;display:block}.aksi.tengah{justify-content:center}
</style>`;

const SKRIP_TIMER = `(function(){var e=document.getElementById("sisa");if(!e)return;var s=parseInt(e.getAttribute("data-sisa"),10);function t(){e.textContent=Math.floor(s/60)+":"+("0"+(s%60)).slice(-2)}t();var i=setInterval(function(){s--;if(s<=0){clearInterval(i);s=0}t()},1000)})();`;

async function aktifkan(env, p) {
  const ubah = await env.DB.prepare("UPDATE pembayaran SET status = 'lunas' WHERE order_id = ? AND status != 'lunas'").bind(p.order_id).run();
  if (!ubah.meta?.changes) return false;
  const paket = PAKET[p.paket];
  const l = await env.DB.prepare("SELECT sampai FROM langganan WHERE user_id = ?").bind(p.user_id).first();
  const dasar = Math.max(l?.sampai ?? 0, sekarang());
  await env.DB.prepare("INSERT INTO langganan (user_id, paket, sampai) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET paket = excluded.paket, sampai = excluded.sampai")
    .bind(p.user_id, p.paket, dasar + paket.hari * 86400).run();
  return true;
}

// Kode unik 1-99 ditambahkan ke nominal supaya pengelola bisa mencocokkan mutasi; tidak sama dengan tagihan aktif lain.
async function buatOrder(env, userId, kunci) {
  const t = sekarang();
  const { results } = await env.DB.prepare(
    "SELECT kode_unik FROM pembayaran WHERE paket = ? AND kode_unik > 0 AND ((status = 'menunggu' AND kadaluarsa > ?) OR status = 'menunggu_konfirmasi')"
  ).bind(kunci, t).all();
  const dipakai = new Set(results.map((x) => x.kode_unik));
  const semua = Array.from({ length: 99 }, (_, i) => i + 1);
  const bebas = semua.filter((k) => !dipakai.has(k));
  const pilihan = bebas.length ? bebas : semua;
  const kode = pilihan[crypto.getRandomValues(new Uint32Array(1))[0] % pilihan.length];
  const orderId = `ord_${acak(10)}`;
  await env.DB.prepare("INSERT INTO pembayaran (order_id, user_id, paket, jumlah, status, kode_unik, kadaluarsa, dibuat) VALUES (?, ?, ?, ?, 'menunggu', ?, ?, ?)")
    .bind(orderId, userId, kunci, PAKET[kunci].harga + kode, kode, t + MASA, t).run();
  return orderId;
}

export async function langganan(req, env, url, u, kunci) {
  const paket = PAKET[kunci];
  if (!paket) return new Response("paket tidak ada", { status: 404 });
  if (modeManual(url, env)) {
    const ada = await env.DB.prepare("SELECT order_id FROM pembayaran WHERE user_id = ? AND paket = ? AND status = 'menunggu' AND kadaluarsa > ? ORDER BY dibuat DESC LIMIT 1")
      .bind(u.id, kunci, sekarang()).first();
    return alih(`/bayar/${ada ? ada.order_id : await buatOrder(env, u.id, kunci)}`);
  }
  const orderId = `ord_${acak(10)}`;
  if (!env.SUMOPOD_API_KEY) return halaman("Pembayaran", `<p class="galat">Kunci SumoPod belum diatur di server.</p><p><a href="/akun">Kembali</a></p>`, { status: 503, masuk: true });
  const r = await fetch(`${env.SUMOPOD_BASE}/api/v1/payments`, {
    method: "POST",
    headers: { "content-type": "application/json", "X-Api-Key": env.SUMOPOD_API_KEY },
    body: JSON.stringify({ order_id: orderId, amount: paket.harga, currency: "IDR", payment_method_type_code: "QRIS" }),
  });
  const j = await r.json().catch(() => ({}));
  const d = j.data ?? j;
  const link = d.payment_link_url;
  if (!r.ok || typeof link !== "string" || !link.startsWith("https://")) return halaman("Pembayaran", `<p class="galat">Pembayaran gagal dibuat. Coba lagi nanti.</p><p><a href="/akun">Kembali</a></p>`, { status: 502, masuk: true });
  await env.DB.prepare("INSERT INTO pembayaran (order_id, user_id, paket, jumlah, status, payment_id, link, dibuat) VALUES (?, ?, ?, ?, 'menunggu', ?, ?, ?)")
    .bind(orderId, u.id, kunci, paket.harga, d.payment_id ?? null, link, sekarang()).run();
  return new Response(null, { status: 303, headers: { location: link } });
}

const ambil = (env, u, id) =>
  env.DB.prepare("SELECT order_id, user_id, paket, jumlah, kode_unik, status, kadaluarsa, dibuat FROM pembayaran WHERE order_id = ? AND user_id = ?").bind(id, u.id).first();

const tidakAda = () => halaman("Tidak ditemukan", "<h1>Tidak ditemukan</h1>", { status: 404, masuk: true });

const formAksi = (id, aksi, teks, kelas = "") => `<form class="sebaris" method="post" action="/bayar/${id}/${aksi}"><button class="${kelas}">${teks}</button></form>`;

const blokHabis = (id, tampil) => `<div class="habis${tampil ? " tampil" : ""}" style="animation-delay:var(--sisa,0s)"><div class="kartu"><span class="besar-ikon">⌛</span><b>Waktu habis</b>
<p class="kecil">QR disembunyikan. Buat QR baru untuk bayar. Kalau tadi sudah terlanjur bayar, tekan "Saya sudah bayar".</p>
<div class="aksi tengah">${formAksi(id, "perbarui", "Refresh QR")}${formAksi(id, "cek", "Saya sudah bayar", "garis")}</div></div></div>`;

export async function halamanBayar(req, env, url, u, id) {
  const p = await ambil(env, u, id);
  if (!p) return tidakAda();
  if (!p.kadaluarsa) return alih("/akun");
  const paket = PAKET[p.paket];
  const t = sekarang();
  if (p.status === "menunggu" && p.kadaluarsa <= t) {
    await env.DB.prepare("UPDATE pembayaran SET status = 'kedaluwarsa' WHERE order_id = ? AND status = 'menunggu'").bind(id).run();
    p.status = "kedaluwarsa";
  }
  const sim = modeSimulasiBoleh(url, env) ? `<p class="catatan">SIMULASI lokal: "Cek pembayaran" langsung berhasil. Tidak ada uang sungguhan.</p>` : "";
  const opsi = { masuk: true };

  if (p.status === "lunas") {
    const l = await env.DB.prepare("SELECT sampai FROM langganan WHERE user_id = ?").bind(u.id).first();
    return halaman("Pembayaran", `${CSS_BAYAR}<div class="kartu bayar"><span class="besar-ikon">✅</span><h1>Pembayaran berhasil</h1>
<p>Paket ${esc(paket.nama)} aktif${l && l.sampai > t ? ` sampai ${tgl(l.sampai)}` : ""}. Semua fitur terbuka: ${esc(paket.fitur)}.</p>${sim}
<div class="aksi tengah"><a class="tombol" href="/app">Mulai pakai</a><a class="tombol garis" href="/akun">Ke Akun</a></div></div>`, opsi);
  }
  if (p.status === "menunggu_konfirmasi") {
    return halaman("Pembayaran", `${CSS_BAYAR}<div class="kartu bayar"><span class="besar-ikon">⏳</span><h1>Pembayaran tercatat</h1>
<p>Nominal ${rp(p.jumlah)}. Pengelola mencocokkannya dengan mutasi QRIS. Paket aktif setelah dikonfirmasi, lalu semua fitur terbuka.</p>
<p class="kecil">Nomor order: ${esc(p.order_id)} (dibuat ${waktu(p.dibuat)})</p>
<div class="aksi tengah"><a class="tombol" href="/bayar/${esc(p.order_id)}">Muat ulang status</a><a class="tombol garis" href="/akun">Ke Akun</a></div></div>`, opsi);
  }
  if (p.status !== "menunggu") {
    return halaman("Pembayaran", `${CSS_BAYAR}<div class="bayar"><h1>Tagihan ${esc(NAMA_STATUS[p.status] ?? p.status)}</h1>${blokHabis(id, true)}</div>`, opsi);
  }
  const sisa = p.kadaluarsa - t;
  return halaman("Pembayaran", `${CSS_BAYAR}<div class="kartu bayar" style="--sisa:${sisa}s"><h1>Bayar paket ${esc(paket.nama)}</h1>${sim}
<div class="nominal">${rp(p.jumlah)}</div>
<p class="kecil">Harga ${rp(paket.harga)} + kode unik ${rp(p.kode_unik)}. Isi nominal persis ini.</p>
<div class="qr" style="animation-delay:${sisa}s"><img src="/qris.jpg" alt="QRIS pembayaran" width="340"></div>
<p class="waktu" style="animation-delay:${sisa}s">Sisa waktu <b id="sisa" data-sisa="${sisa}">${Math.floor(sisa / 60)}:${String(sisa % 60).padStart(2, "0")}</b></p>
<div class="qr" style="animation-delay:${sisa}s"><ol class="langkah"><li>Scan QRIS dengan e-wallet atau m-banking apa saja.</li><li>Isi nominal ${rp(p.jumlah)} lalu bayar.</li><li>Tekan "Cek pembayaran".</li></ol>
${formAksi(id, "cek", "Cek pembayaran")}</div>
${blokHabis(id, false).replace('animation-delay:var(--sisa,0s)', `animation-delay:${sisa}s`)}
<p class="kecil"><a href="/akun">Kembali ke Akun</a></p></div>`, { masuk: true, skrip: SKRIP_TIMER });
}

export async function perbarui(req, env, url, u, id) {
  const p = await ambil(env, u, id);
  if (!p || !p.kadaluarsa) return alih("/akun");
  if (p.status === "lunas" || p.status === "menunggu_konfirmasi") return alih(`/bayar/${id}`);
  await env.DB.prepare("UPDATE pembayaran SET status = 'kedaluwarsa' WHERE order_id = ? AND status = 'menunggu'").bind(id).run();
  return alih(`/bayar/${await buatOrder(env, u.id, p.paket)}`);
}

export async function cekBayar(req, env, url, u, id) {
  const p = await ambil(env, u, id);
  if (!p || !p.kadaluarsa) return alih("/akun");
  if (p.status === "menunggu" || p.status === "kedaluwarsa") {
    if (modeSimulasiBoleh(url, env)) await aktifkan(env, p);
    else await env.DB.prepare("UPDATE pembayaran SET status = 'menunggu_konfirmasi' WHERE order_id = ? AND status IN ('menunggu', 'kedaluwarsa')").bind(id).run();
  }
  return alih(`/bayar/${id}`);
}

export async function konfirmasiBatal(req, env, url, u) {
  const l = await env.DB.prepare("SELECT paket, sampai FROM langganan WHERE user_id = ?").bind(u.id).first();
  if (!l || l.sampai <= sekarang()) return alih("/akun");
  return halaman("Akun", `<div class="kartu sempit"><h1>Batalkan langganan?</h1>
<p>Semua fitur berbayar langsung nonaktif dan akun kembali ke paket gratis. Sisa masa aktif sampai ${tgl(l.sampai)} tidak dikembalikan. Data Anda tetap tersimpan.</p>
<div class="aksi"><form method="post" action="/langganan/batal"><button class="bahaya">Ya, batalkan langganan</button></form><a class="tombol garis" href="/akun">Kembali</a></div></div>`, { masuk: true });
}

export async function batalkan(req, env, url, u) {
  await env.DB.prepare("DELETE FROM langganan WHERE user_id = ?").bind(u.id).run();
  return alih("/akun?batal=1");
}

export function kartuLangganan({ sampai, riwayat, kunci, gratis, ekstra = "", info = "" }) {
  const paket = PAKET[kunci];
  const aktif = sampai
    ? `<p>✅ Aktif sampai ${tgl(sampai)} (paket ${esc(paket.nama)}). Semua fitur terbuka. ${ekstra}</p>
<div class="aksi"><form method="post" action="/langganan/${kunci}"><button class="garis">Perpanjang ${rp(paket.harga)} / ${paket.hari} hari</button></form><a class="tombol garis" href="/langganan/batal">Batalkan langganan</a></div>`
    : `<p>${gratis}</p><form method="post" action="/langganan/${kunci}"><button>Bayar ${rp(paket.harga)} untuk ${paket.hari} hari (QRIS)</button></form>`;
  const daftar = riwayat.map((b) => `<li>${b.kadaluarsa ? `<a href="/bayar/${esc(b.order_id)}">${esc(b.order_id)}</a>` : esc(b.order_id)}: ${rp(b.jumlah)}, ${esc(NAMA_STATUS[b.status] ?? b.status)}</li>`).join("") || "<li>Belum ada pembayaran</li>";
  return `<div class="kartu"><h2>Langganan</h2>${info ? `<p class="catatan">${info}</p>` : ""}${aktif}<ul class="kecil">${daftar}</ul></div>`;
}

export async function admin(req, env, url) {
  if (!env.ADMIN_TOKEN) return halaman("Admin", `<div class="kartu sempit"><h1>Admin belum diatur</h1><p class="kecil">Isi secret ADMIN_TOKEN di server.</p></div>`, { status: 503 });
  if (url.pathname !== "/admin/pembayaran") return halaman("Tidak ditemukan", "<h1>Tidak ditemukan</h1>", { status: 404 });
  const formMasuk = (pesan = "", status = 200) => halaman("Admin", `<div class="kartu sempit"><h1>Konfirmasi pembayaran</h1>${pesan}
<form method="post" action="/admin/pembayaran"><label>Token admin<input name="token" type="password" required autocomplete="off"></label><button>Buka</button></form></div>`, { status });
  if (req.method === "GET") return formMasuk();
  if (req.method !== "POST") return new Response("metode tidak didukung", { status: 405 });
  const kunciGagal = `admin:${req.headers.get("cf-connecting-ip") || "lokal"}`;
  if (await terkunci(env, kunciGagal)) return formMasuk(`<p class="galat">Terlalu banyak percobaan. Coba lagi dalam 15 menit.</p>`, 429);
  const f = await formData(req);
  if (!(await sama(f.token ?? "", env.ADMIN_TOKEN))) {
    await catatGagal(env, kunciGagal);
    return formMasuk(`<p class="galat">Token salah.</p>`, 401);
  }
  await env.DB.prepare("DELETE FROM percobaan WHERE kunci = ?").bind(kunciGagal).run();
  let info = "";
  if (f.aksi === "konfirmasi" && POLA_ORDER.test(f.order_id ?? "")) {
    const p = await env.DB.prepare("SELECT order_id, user_id, paket, status FROM pembayaran WHERE order_id = ? AND kadaluarsa IS NOT NULL").bind(f.order_id).first();
    if (p && (await aktifkan(env, p))) info = `<p class="catatan">Order ${esc(p.order_id)} dikonfirmasi: langganan aktif.</p>`;
    else info = `<p class="galat">Order tidak ditemukan atau sudah lunas.</p>`;
  }
  const { results } = await env.DB.prepare(
    `SELECT p.order_id, p.jumlah, p.status, p.dibuat, u.email FROM pembayaran p JOIN pengguna u ON u.id = p.user_id
     WHERE p.kadaluarsa IS NOT NULL AND p.status != 'lunas' ORDER BY (p.status = 'menunggu_konfirmasi') DESC, p.dibuat DESC LIMIT 30`
  ).all();
  const baris = results.map((b) => `<tr><td>${esc(b.email)}<br><span class="kecil">${esc(b.order_id)} · ${waktu(b.dibuat)}</span></td><td><b>${rp(b.jumlah)}</b></td><td>${esc(NAMA_STATUS[b.status] ?? b.status)}</td>
<td><form method="post" action="/admin/pembayaran"><input type="hidden" name="token" value="${esc(f.token)}"><input type="hidden" name="aksi" value="konfirmasi"><input type="hidden" name="order_id" value="${esc(b.order_id)}"><button>Konfirmasi</button></form></td></tr>`).join("");
  return halaman("Admin", `<h1>Konfirmasi pembayaran</h1>${info}<p class="kecil">Cocokkan nominal persis dengan mutasi QRIS sebelum menekan Konfirmasi. Yang menunggu konfirmasi ada di atas.</p>
<div class="kartu"><table><tr><th>Pengguna</th><th>Nominal</th><th>Status</th><th></th></tr>${baris || `<tr><td colspan="4">Tidak ada tagihan yang belum lunas.</td></tr>`}</table></div>
<form method="post" action="/admin/pembayaran"><input type="hidden" name="token" value="${esc(f.token)}"><button class="garis">Muat ulang</button></form>`);
}

export async function webhook(req, env) {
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
    await aktifkan(env, p);
    return Response.json({ ok: true });
  }
  if (peristiwa === "payment.failed" || peristiwa === "payment.expired") {
    if (p.status === "menunggu") await env.DB.prepare("UPDATE pembayaran SET status = ? WHERE order_id = ?").bind(peristiwa === "payment.failed" ? "gagal" : "kedaluwarsa", p.order_id).run();
    return Response.json({ ok: true });
  }
  return Response.json({ diabaikan: "peristiwa tidak dikenal" });
}
