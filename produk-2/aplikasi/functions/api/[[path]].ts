/**
 * API Sisa Untung — Cloudflare Pages Functions + D1 (gratis).
 *
 *   POST   /api/auth/register   { name, shop, email, password }
 *   POST   /api/auth/login      { email, password }
 *   POST   /api/auth/logout
 *   GET    /api/auth/me         -> { user, data, updatedAt }
 *   POST   /api/auth/password   { oldPassword, newPassword }
 *   PUT    /api/profile         { name, shop }
 *   DELETE /api/account         { password }
 *   GET    /api/data            -> { data, updatedAt }
 *   PUT    /api/data            { data }
 *   POST   /api/auth/forgot     { email }            -> kirim tautan atur ulang lewat Resend
 *   POST   /api/auth/reset      { token, password }
 *
 * Variabel lingkungan: RESEND_API_KEY (rahasia), MAIL_FROM (mis. "Sisa Untung <halo@domainmu.com>").
 * Sesi memakai cookie HttpOnly; kata sandi di-hash PBKDF2 di server.
 */

interface D1Result<T> {
  results: T[]
}
interface D1Stmt {
  bind(...v: unknown[]): D1Stmt
  first<T = Record<string, unknown>>(): Promise<T | null>
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>
  run(): Promise<unknown>
}
interface D1 {
  prepare(sql: string): D1Stmt
  batch(s: D1Stmt[]): Promise<unknown>
}
interface Env {
  DB: D1
  RESEND_API_KEY?: string
  MAIL_FROM?: string
  /** Hanya untuk uji lokal: tautan dikembalikan di respons, bukan dikirim. */
  DEV_MAIL_LOG?: string
}
interface Ctx {
  request: Request
  env: Env
  params: { path?: string[] }
}

interface UserRow {
  id: string
  email: string
  name: string
  shop: string
  salt: string
  hash: string
  created_at: string
}

const COOKIE = 'su_sess'
const SESSION_DAYS = 30
const MAX_DATA_BYTES = 900_000 // batas baris D1 ~1 MB
const PBKDF2_ITER = 100_000
const LOGIN_LIMIT = 8 // percobaan gagal per 15 menit per email
const LOGIN_WINDOW = 15 * 60 * 1000
const FORGOT_LIMIT = 3 // permintaan email atur ulang per 15 menit per email
const RESET_MINUTES = 30

/* ---------- util ---------- */

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: 'email' | 'password' | 'name',
  ) {
    super(message)
  }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  })

const enc = new TextEncoder()
const hex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
const randomHex = (bytes: number) => hex(crypto.getRandomValues(new Uint8Array(bytes)).buffer)
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)))

async function pbkdf2(password: string, salt: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: PBKDF2_ITER }, key, 256)
  return hex(bits)
}

/** Bandingkan string tanpa membocorkan waktu. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

async function body<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T
  } catch {
    throw new HttpError(400, 'Permintaan tidak valid.')
  }
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function checkPassword(pw: unknown): string {
  if (typeof pw !== 'string' || pw.length < 8) throw new HttpError(400, 'Kata sandi minimal 8 karakter.', 'password')
  if (pw.length > 200) throw new HttpError(400, 'Kata sandi terlalu panjang.', 'password')
  return pw
}

const publicUser = (u: UserRow) => ({ id: u.id, email: u.email, name: u.name, shop: u.shop, createdAt: u.created_at })

function cookieHeader(req: Request, token: string, maxAge: number) {
  const secure = new URL(req.url).protocol === 'https:' ? '; Secure' : ''
  return `${COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

function readCookie(req: Request) {
  const raw = req.headers.get('cookie') ?? ''
  const m = raw.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`))
  return m?.[1] ?? null
}

async function startSession(env: Env, req: Request, userId: string) {
  const token = randomHex(32)
  const expires = Date.now() + SESSION_DAYS * 86400_000
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), userId, expires).run()
  // Bersihkan sesi kedaluwarsa sesekali.
  if (Math.random() < 0.05) await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(Date.now()).run()
  return cookieHeader(req, token, SESSION_DAYS * 86400)
}

async function requireUser(env: Env, req: Request): Promise<UserRow & { tokenHash: string }> {
  const token = readCookie(req)
  if (!token) throw new HttpError(401, 'Sesi berakhir. Silakan masuk lagi.')
  const tokenHash = await sha256(token)
  const row = await env.DB.prepare(
    'SELECT u.*, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?',
  )
    .bind(tokenHash)
    .first<UserRow & { expires_at: number }>()
  if (!row || row.expires_at < Date.now()) throw new HttpError(401, 'Sesi berakhir. Silakan masuk lagi.')
  return { ...row, tokenHash }
}

async function loadData(env: Env, userId: string) {
  const row = await env.DB.prepare('SELECT data, updated_at FROM user_data WHERE user_id = ?').bind(userId).first<{ data: string; updated_at: string }>()
  return row ? { data: JSON.parse(row.data), updatedAt: row.updated_at } : { data: null, updatedAt: null }
}

function validateData(d: unknown): string {
  if (!d || typeof d !== 'object') throw new HttpError(400, 'Data tidak valid.')
  const o = d as Record<string, unknown>
  if (!Array.isArray(o.products) || !Array.isArray(o.history) || typeof o.fees !== 'object' || o.fees === null) throw new HttpError(400, 'Data tidak valid.')
  const s = JSON.stringify({ products: o.products, fees: o.fees, history: o.history })
  if (enc.encode(s).length > MAX_DATA_BYTES) throw new HttpError(413, 'Data terlalu besar untuk disimpan.')
  return s
}

async function rateLimit(env: Env, key: string, limit = LOGIN_LIMIT) {
  const now = Date.now()
  const row = await env.DB.prepare('SELECT count, window_start FROM login_attempts WHERE key = ?').bind(key).first<{ count: number; window_start: number }>()
  if (row && now - row.window_start < LOGIN_WINDOW && row.count >= limit)
    throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.')
}
async function recordFailure(env: Env, key: string) {
  const now = Date.now()
  await env.DB.prepare(
    `INSERT INTO login_attempts (key, count, window_start) VALUES (?1, 1, ?2)
     ON CONFLICT(key) DO UPDATE SET
       count = CASE WHEN ?2 - window_start > ?3 THEN 1 ELSE count + 1 END,
       window_start = CASE WHEN ?2 - window_start > ?3 THEN ?2 ELSE window_start END`,
  )
    .bind(key, now, LOGIN_WINDOW)
    .run()
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`)

function resetEmail(name: string, link: string) {
  const n = escapeHtml(name)
  const html = `<!doctype html><html lang="id"><body style="margin:0;background:#f3f6fb;font-family:Arial,Helvetica,sans-serif;color:#142b4d">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:20px;padding:32px">
<tr><td style="font-size:20px;font-weight:bold;padding-bottom:4px">Sisa <span style="color:#2563eb">Untung</span></td></tr>
<tr><td style="font-size:22px;font-weight:bold;padding:20px 0 8px">Atur ulang kata sandi</td></tr>
<tr><td style="font-size:15px;line-height:1.6;color:#33425a">Halo ${n}, ada permintaan untuk mengganti kata sandi akun Sisa Untung kamu. Tekan tombol di bawah untuk membuat kata sandi baru. Tautan berlaku ${RESET_MINUTES} menit dan hanya bisa dipakai sekali.</td></tr>
<tr><td style="padding:24px 0"><a href="${link}" style="display:inline-block;background:#142b4d;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 28px;border-radius:999px">Buat kata sandi baru</a></td></tr>
<tr><td style="font-size:13px;line-height:1.6;color:#5b6b82">Bukan kamu yang meminta? Abaikan email ini; kata sandimu tidak berubah.<br>Jika tombol tidak berfungsi, salin tautan ini ke browser:<br><span style="word-break:break-all;color:#2563eb">${escapeHtml(link)}</span></td></tr>
</table></td></tr></table></body></html>`
  const text = `Halo ${name},\n\nBuka tautan ini untuk membuat kata sandi baru Sisa Untung (berlaku ${RESET_MINUTES} menit, sekali pakai):\n${link}\n\nBukan kamu yang meminta? Abaikan email ini.`
  return { html, text }
}

async function sendMail(env: Env, to: string, subject: string, body: { html: string; text: string }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM || 'Sisa Untung <onboarding@resend.dev>', to: [to], subject, ...body }),
  })
  if (!res.ok) {
    console.error('Resend gagal', res.status, await res.text())
    throw new HttpError(502, 'Email gagal dikirim. Coba lagi beberapa saat lagi.')
  }
}

const isLocal = (req: Request) => ['127.0.0.1', 'localhost'].includes(new URL(req.url).hostname)

/* ---------- handler ---------- */

async function route(ctx: Ctx): Promise<Response> {
  const { request: req, env } = ctx
  const path = (ctx.params.path ?? []).join('/')
  const method = req.method.toUpperCase()

  // Tolak permintaan lintas situs yang mengubah data (cookie SameSite=Lax sudah membantu).
  if (method !== 'GET') {
    const origin = req.headers.get('origin')
    if (origin && new URL(origin).host !== new URL(req.url).host) throw new HttpError(403, 'Asal permintaan tidak diizinkan.')
  }

  if (path === 'auth/register' && method === 'POST') {
    const b = await body<Record<string, unknown>>(req)
    const name = str(b.name, 80)
    const shop = str(b.shop, 80)
    const email = str(b.email, 160).toLowerCase()
    if (!name) throw new HttpError(400, 'Nama wajib diisi.', 'name')
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Format email tidak valid.', 'email')
    const password = checkPassword(b.password)
    const exists = await env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(email).first()
    if (exists) throw new HttpError(409, 'Email ini sudah terdaftar. Silakan masuk.', 'email')

    const id = crypto.randomUUID()
    const salt = randomHex(16)
    const now = new Date().toISOString()
    let initial = JSON.stringify({ products: [], fees: {}, history: [] })
    if (b.data) initial = validateData(b.data) // pindahan data lama dari browser
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users (id, email, name, shop, salt, hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, email, name, shop, salt, await pbkdf2(password, salt), now),
      env.DB.prepare('INSERT INTO user_data (user_id, data, updated_at) VALUES (?, ?, ?)').bind(id, initial, now),
    ])
    const user = (await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>())!
    return json({ user: publicUser(user), ...(await loadData(env, id)) }, 201, { 'set-cookie': await startSession(env, req, id) })
  }

  if (path === 'auth/login' && method === 'POST') {
    const b = await body<Record<string, unknown>>(req)
    const email = str(b.email, 160).toLowerCase()
    const password = typeof b.password === 'string' ? b.password : ''
    const key = `login:${email}`
    await rateLimit(env, key)
    const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>()
    // Hash tetap dihitung walau email tidak ada, supaya pesan dan lama respons tidak membocorkan akun.
    const hashed = await pbkdf2(password, user?.salt ?? 'tanpa-akun')
    if (!user || !safeEqual(hashed, user.hash)) {
      await recordFailure(env, key)
      throw new HttpError(401, 'Email atau kata sandi salah.', 'password')
    }
    await env.DB.prepare('DELETE FROM login_attempts WHERE key = ?').bind(key).run()
    return json({ user: publicUser(user), ...(await loadData(env, user.id)) }, 200, { 'set-cookie': await startSession(env, req, user.id) })
  }

  if (path === 'auth/logout' && method === 'POST') {
    const token = readCookie(req)
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run()
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader(req, '', 0) })
  }

  if (path === 'auth/forgot' && method === 'POST') {
    const devMode = env.DEV_MAIL_LOG === '1' && isLocal(req)
    if (!env.RESEND_API_KEY && !devMode) throw new HttpError(503, 'Layanan email belum aktif. Hubungi pengelola Sisa Untung.')
    const b = await body<Record<string, unknown>>(req)
    const email = str(b.email, 160).toLowerCase()
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Format email tidak valid.', 'email')
    const key = `forgot:${email}`
    await rateLimit(env, key, FORGOT_LIMIT)
    await recordFailure(env, key)
    // Jawaban selalu sama, terdaftar atau tidak, supaya email orang lain tidak bisa ditebak.
    const done = { ok: true, message: 'Jika email terdaftar, tautan atur ulang sudah dikirim.' }
    const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>()
    if (!user) return json(done)
    const token = randomHex(32)
    await env.DB.batch([
      env.DB.prepare('DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?').bind(user.id, Date.now()),
      env.DB.prepare('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), user.id, Date.now() + RESET_MINUTES * 60_000),
    ])
    const link = `${new URL(req.url).origin}/#/reset-sandi?token=${token}`
    if (devMode) return json({ ...done, devLink: link })
    await sendMail(env, user.email, 'Atur ulang kata sandi Sisa Untung', resetEmail(user.name, link))
    return json(done)
  }

  if (path === 'auth/reset' && method === 'POST') {
    const b = await body<Record<string, unknown>>(req)
    const token = typeof b.token === 'string' && /^[a-f0-9]{64}$/.test(b.token) ? b.token : ''
    const password = checkPassword(b.password)
    const bad = new HttpError(400, 'Tautan tidak berlaku atau sudah kedaluwarsa. Minta tautan baru.')
    if (!token) throw bad
    const tokenHash = await sha256(token)
    const row = await env.DB.prepare('SELECT user_id, expires_at FROM password_resets WHERE token_hash = ?').bind(tokenHash).first<{ user_id: string; expires_at: number }>()
    if (!row || row.expires_at < Date.now()) throw bad
    const salt = randomHex(16)
    // Sandi baru: token dipakai habis, semua sesi lama dikeluarkan, kunci percobaan masuk dibuka.
    const user = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(row.user_id).first<{ email: string }>()
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET salt = ?, hash = ? WHERE id = ?').bind(salt, await pbkdf2(password, salt), row.user_id),
      env.DB.prepare('DELETE FROM password_resets WHERE user_id = ?').bind(row.user_id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id),
      env.DB.prepare('DELETE FROM login_attempts WHERE key = ?').bind(`login:${user?.email ?? ''}`),
    ])
    return json({ ok: true })
  }

  if (path === 'auth/me' && method === 'GET') {
    const user = await requireUser(env, req)
    return json({ user: publicUser(user), ...(await loadData(env, user.id)) })
  }

  if (path === 'auth/password' && method === 'POST') {
    const user = await requireUser(env, req)
    const b = await body<Record<string, unknown>>(req)
    if (!safeEqual(await pbkdf2(typeof b.oldPassword === 'string' ? b.oldPassword : '', user.salt), user.hash))
      throw new HttpError(401, 'Kata sandi lama salah.', 'password')
    const next = checkPassword(b.newPassword)
    const salt = randomHex(16)
    // Ganti kata sandi = keluarkan semua perangkat lain.
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET salt = ?, hash = ? WHERE id = ?').bind(salt, await pbkdf2(next, salt), user.id),
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(user.id, user.tokenHash),
    ])
    return json({ ok: true })
  }

  if (path === 'profile' && method === 'PUT') {
    const user = await requireUser(env, req)
    const b = await body<Record<string, unknown>>(req)
    const name = str(b.name, 80)
    if (!name) throw new HttpError(400, 'Nama wajib diisi.', 'name')
    const shop = str(b.shop, 80)
    await env.DB.prepare('UPDATE users SET name = ?, shop = ? WHERE id = ?').bind(name, shop, user.id).run()
    return json({ user: publicUser({ ...user, name, shop }) })
  }

  if (path === 'account' && method === 'DELETE') {
    const user = await requireUser(env, req)
    const b = await body<Record<string, unknown>>(req)
    const key = `delete:${user.email}`
    await rateLimit(env, key)
    if (!safeEqual(await pbkdf2(typeof b.password === 'string' ? b.password : '', user.salt), user.hash)) {
      await recordFailure(env, key)
      // 403, bukan 401: sesinya masih sah, hanya kata sandinya yang salah.
      throw new HttpError(403, 'Kata sandi salah.', 'password')
    }
    await env.DB.batch([
      env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id),
      env.DB.prepare('DELETE FROM user_data WHERE user_id = ?').bind(user.id),
      env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id),
    ])
    return json({ ok: true }, 200, { 'set-cookie': cookieHeader(req, '', 0) })
  }

  if (path === 'data' && method === 'GET') {
    const user = await requireUser(env, req)
    return json(await loadData(env, user.id))
  }

  if (path === 'data' && method === 'PUT') {
    const user = await requireUser(env, req)
    const b = await body<{ data?: unknown }>(req)
    const s = validateData(b.data)
    const now = new Date().toISOString()
    await env.DB.prepare(
      'INSERT INTO user_data (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at',
    )
      .bind(user.id, s, now)
      .run()
    return json({ ok: true, updatedAt: now })
  }

  throw new HttpError(404, 'Tidak ditemukan.')
}

export const onRequest = async (ctx: Ctx): Promise<Response> => {
  try {
    return await route(ctx)
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message, field: e.field }, e.status)
    console.error(e)
    return json({ error: 'Terjadi kesalahan di server. Coba lagi.' }, 500)
  }
}
