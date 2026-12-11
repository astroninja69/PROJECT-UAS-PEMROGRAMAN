// Langganan lewat SumoPod (QRIS) dan webhook. Diambil dari kerangka-saas; belum diuji ke SumoPod Sandbox.
import { halaman } from "./ui.js";
import { acak, sama, sekarang } from "./akun.js";

export const PAKET = { dasar: { nama: "Dasar", harga: 25000, hari: 30 } };

const modeSimulasiBoleh = (url, env) => env.MODE === "simulasi" && ["localhost", "127.0.0.1"].includes(url.hostname);

export async function langganan(req, env, url, u, kunci) {
  const paket = PAKET[kunci];
  if (!paket) return new Response("paket tidak ada", { status: 404 });
  const orderId = `ord_${acak(10)}`;
  let link, paymentId = null;
  if (modeSimulasiBoleh(url, env)) {
    link = `${url.origin}/akun`;
  } else {
    if (!env.SUMOPOD_API_KEY) return halaman("Pembayaran", `<p class="galat">Kunci SumoPod belum diatur di server.</p><p><a href="/akun">Kembali</a></p>`, { status: 503, masuk: true });
    const r = await fetch(`${env.SUMOPOD_BASE}/api/v1/payments`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Api-Key": env.SUMOPOD_API_KEY },
      body: JSON.stringify({ order_id: orderId, amount: paket.harga, currency: "IDR", payment_method_type_code: "QRIS" }),
    });
    const j = await r.json().catch(() => ({}));
    const d = j.data ?? j;
    link = d.payment_link_url;
    paymentId = d.payment_id ?? null;
    if (!r.ok || typeof link !== "string" || !link.startsWith("https://")) return halaman("Pembayaran", `<p class="galat">Pembayaran gagal dibuat. Coba lagi nanti.</p><p><a href="/akun">Kembali</a></p>`, { status: 502, masuk: true });
  }
  await env.DB.prepare("INSERT INTO pembayaran (order_id, user_id, paket, jumlah, status, payment_id, link, dibuat) VALUES (?, ?, ?, ?, 'menunggu', ?, ?, ?)")
    .bind(orderId, u.id, kunci, paket.harga, paymentId, link, sekarang()).run();
  return new Response(null, { status: 303, headers: { location: link } });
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
