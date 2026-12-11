/**
 * Penyimpanan data Sisa Untung.
 * - Akun & data tersimpan di database server (Cloudflare D1) lewat /api.
 * - Salinan disimpan di localStorage sebagai cache: aplikasi terbuka instan dan tetap bisa
 *   dipakai saat offline; perubahan dikirim ulang ke server begitu koneksi kembali.
 * - Akun demo hanya hidup di browser (tidak pernah dikirim ke server).
 */
import { calculate, type Platform } from './calc'
import type { FeeChangeSummary, FeeSetting, HistoryEntry, Product, User, UserData } from './types'

const ME = 'su:me'
const dataKey = (uid: string) => `su:data:${uid}`
const dirtyKey = (uid: string) => `su:dirty:${uid}`
// Kunci versi lama (akun yang dulu hanya tersimpan di browser).
const LEGACY_USERS = 'su:users'
const LEGACY_SESSION = 'su:session'
const DEMO_ID = 'demo'

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage penuh / diblokir: abaikan, server tetap menyimpan */
  }
}
function remove(key: string) {
  try {
    localStorage.removeItem(key)
  } catch {
    /* noop */
  }
}

export const uid = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

/* ---------- Panggilan API ---------- */

export class AuthError extends Error {
  field?: 'email' | 'password' | 'name'
  status: number
  constructor(message: string, field?: AuthError['field'], status = 0) {
    super(message)
    this.field = field
    this.status = status
  }
}

async function api<T>(path: string, init: { method?: string; body?: unknown; keepalive?: boolean } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/${path}`, {
      method: init.method ?? 'GET',
      credentials: 'same-origin',
      keepalive: init.keepalive,
      headers: init.body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new AuthError('Tidak bisa terhubung ke server. Periksa koneksi internet Anda.', undefined, 0)
  }
  const payload = (await res.json().catch(() => ({}))) as { error?: string; field?: AuthError['field'] } & T
  if (!res.ok) throw new AuthError(payload.error ?? 'Terjadi kesalahan. Coba lagi.', payload.field, res.status)
  return payload
}

interface Session {
  user: User
  data: UserData | null
}

/* ---------- Cache lokal ---------- */

export function currentUser(): User | null {
  return read<User | null>(ME, null)
}
function cacheUser(u: User | null) {
  if (u) write(ME, u)
  else remove(ME)
}

export function emptyData(): UserData {
  return { products: [], fees: {}, history: [] }
}
function normalize(d: Partial<UserData> | null | undefined): UserData {
  return { products: d?.products ?? [], fees: d?.fees ?? {}, history: d?.history ?? [] }
}
export function loadData(userId: string): UserData {
  return normalize(read<UserData | null>(dataKey(userId), null))
}
export function isDirty(userId: string) {
  return read<boolean>(dirtyKey(userId), false)
}

/** Simpan ke cache. `dirty` = belum terkirim ke server. */
export function cacheData(userId: string, data: UserData, dirty: boolean) {
  write(dataKey(userId), data)
  if (dirty) write(dirtyKey(userId), true)
  else remove(dirtyKey(userId))
}

/**
 * Gabungkan hasil server dengan cache: bila ada perubahan lokal yang belum terkirim,
 * versi lokal yang dipakai (lalu dikirim). Selain itu data server yang menang.
 */
function settle(s: Session): { user: User; data: UserData; needsPush: boolean } {
  cacheUser(s.user)
  if (isDirty(s.user.id)) return { user: s.user, data: loadData(s.user.id), needsPush: true }
  const data = normalize(s.data)
  cacheData(s.user.id, data, false)
  return { user: s.user, data, needsPush: false }
}

/* ---------- Auth ---------- */

export async function register(input: { name: string; shop: string; email: string; password: string }) {
  const s = await api<Session>('auth/register', { method: 'POST', body: input })
  return settle(s)
}

export async function login(emailRaw: string, password: string) {
  const email = emailRaw.trim().toLowerCase()
  try {
    return settle(await api<Session>('auth/login', { method: 'POST', body: { email, password } }))
  } catch (e) {
    // Gagal masuk: mungkin akun lama yang dulu hanya tersimpan di browser ini.
    if (e instanceof AuthError && e.status === 401) {
      // Gagal pindah (mis. email sudah ada di server) tetap tampil sebagai gagal masuk biasa.
      const migrated = await migrateLegacy(email, password).catch(() => null)
      if (migrated) return migrated
    }
    throw e
  }
}

/** Ambil sesi dari server. null = belum/tidak lagi masuk. Melempar error bila server tak terjangkau. */
export async function resume() {
  try {
    return settle(await api<Session>('auth/me'))
  } catch (e) {
    if (e instanceof AuthError && e.status === 401) return null
    throw e
  }
}

/** Lupakan sesi di browser ini (cache data tetap ada). */
export function forgetSession() {
  cacheUser(null)
}
export function cacheDemoUser(u: User) {
  if (u.demo) cacheUser(u)
}

/** Keluar di server lalu hapus cache. Data yang belum sempat terkirim tidak dihapus. */
export async function logout(u: User) {
  if (u.demo) return
  if (!isDirty(u.id)) remove(dataKey(u.id))
  await api('auth/logout', { method: 'POST' }).catch(() => undefined)
}

/** Minta tautan atur ulang lewat email. `devLink` hanya muncul saat uji lokal. */
export async function requestReset(email: string) {
  return api<{ message: string; devLink?: string }>('auth/forgot', { method: 'POST', body: { email: email.trim().toLowerCase() } })
}
export async function resetPassword(token: string, password: string) {
  await api('auth/reset', { method: 'POST', body: { token, password } })
}

export async function changePassword(oldPassword: string, newPassword: string) {
  await api('auth/password', { method: 'POST', body: { oldPassword, newPassword } })
}

export async function updateProfile(patch: { name: string; shop: string }): Promise<User> {
  const { user } = await api<{ user: User }>('profile', { method: 'PUT', body: patch })
  cacheUser(user)
  return user
}

export async function deleteAccount(user: User, password: string) {
  if (!user.demo) await api('account', { method: 'DELETE', body: { password } })
  cacheUser(null)
  remove(dataKey(user.id))
  remove(dirtyKey(user.id))
}

/** Kirim data ke server. Penanda "belum terkirim" diurus oleh pemanggil. */
export async function pushData(data: UserData, opts: { keepalive?: boolean } = {}) {
  const body = { data }
  // keepalive dibatasi ~64 KB oleh browser.
  const keepalive = !!opts.keepalive && JSON.stringify(body).length < 60_000
  await api('data', { method: 'PUT', body, keepalive })
}
export function markClean(userId: string) {
  remove(dirtyKey(userId))
}

/* ---------- Pindahan akun lama (localStorage) ---------- */

interface LegacyUser extends User {
  salt: string
  hash: string
}

async function legacyHash(password: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${password}`))
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function migrateLegacy(email: string, password: string) {
  const users = read<LegacyUser[]>(LEGACY_USERS, [])
  const old = users.find((u) => u.email === email && !u.demo)
  if (!old || (await legacyHash(password, old.salt)) !== old.hash) return null
  const data = normalize(read<UserData | null>(dataKey(old.id), null))
  const s = await api<Session>('auth/register', { method: 'POST', body: { name: old.name, shop: old.shop, email, password, data } })
  // Hapus jejak lama setelah berhasil pindah.
  write(LEGACY_USERS, users.filter((u) => u.id !== old.id))
  remove(dataKey(old.id))
  return settle(s)
}

/** Bersihkan sisa sesi versi lama (dipanggil sekali saat aplikasi dimuat). */
export function cleanupLegacySession() {
  remove(LEGACY_SESSION)
  const users = read<LegacyUser[]>(LEGACY_USERS, [])
  if (users.some((u) => u.demo)) write(LEGACY_USERS, users.filter((u) => !u.demo))
}

/* ---------- Demo (hanya di browser) ---------- */

/** Masuk ke akun demo; data contoh dibuat ulang setiap kali agar selalu bersih. */
export function loginDemo(): { user: User; data: UserData } {
  const user: User = { id: DEMO_ID, email: 'demo@sisauntung.example', name: 'Rina (Demo)', shop: 'Toko Rina', createdAt: new Date().toISOString(), demo: true }
  const data = demoData()
  cacheUser(user)
  cacheData(user.id, data, false)
  return { user, data }
}

/* ---------- Data per pengguna ---------- */

export function historyFor(p: Product, kind: HistoryEntry['kind'], title: string, detail: string, at = new Date().toISOString()): HistoryEntry {
  const r = calculate(p)
  return { id: uid(), at, kind, title, detail, productId: p.id, profit: Math.round(r.profit), margin: r.margin }
}

/**
 * Terapkan tarif baru ke semua produk satu platform. Produk di platform lain tidak disentuh.
 */
export function applyFeeChange(data: UserData, platform: Platform, fee: FeeSetting): { data: UserData; summary: FeeChangeSummary } {
  const now = new Date().toISOString()
  const rows: FeeChangeSummary['rows'] = []
  const history: HistoryEntry[] = []
  const products = data.products.map((p) => {
    if (p.platform !== platform) return p
    const before = calculate(p).profit
    const next: Product = { ...p, ...fee, updatedAt: now }
    const after = calculate(next)
    rows.push({ id: p.id, name: p.name, before: Math.round(before), after: Math.round(after.profit), afterMargin: after.margin })
    history.push({ ...historyFor(next, 'fee', next.name, `Dihitung ulang: tarif ${platform} diperbarui`, now), before: Math.round(before) })
    return next
  })
  const summary: FeeChangeSummary = {
    platform,
    before: data.fees[platform] ?? null,
    after: fee,
    rows,
    decreased: rows.filter((r) => r.after < r.before).length,
    becameLoss: rows.filter((r) => r.before >= 0 && r.after < 0).map((r) => r.name),
    stillProfitable: rows.filter((r) => r.after >= 0).length,
  }
  const feeEntry: HistoryEntry = {
    id: uid(),
    at: now,
    kind: 'fee',
    title: `Tarif ${platform} diperbarui`,
    detail: `Admin ${fee.adminPct}% · program ${fee.programPct}% · tetap Rp${fee.fixedFee.toLocaleString('id-ID')} · ${rows.length} produk`,
  }
  return {
    data: { ...data, products, fees: { ...data.fees, [platform]: fee }, history: [feeEntry, ...history, ...data.history].slice(0, 300) },
    summary,
  }
}

/* ---------- Data demo ---------- */

function demoData(): UserData {
  const now = Date.now()
  const day = 86400000
  const mk = (name: string, platform: Platform, v: Omit<Product, 'id' | 'name' | 'platform' | 'createdAt' | 'updatedAt'>, ageDays: number): Product => ({
    id: uid(),
    name,
    platform,
    ...v,
    createdAt: new Date(now - ageDays * day).toISOString(),
    updatedAt: new Date(now - 2 * 3600000).toISOString(),
  })
  const shopee = { adminPct: 12, programPct: 6, fixedFee: 1250 }
  const toped = { adminPct: 8.5, programPct: 4, fixedFee: 1000 }
  const tiktok = { adminPct: 10, programPct: 5, fixedFee: 1500 }
  const lazada = { adminPct: 9, programPct: 3, fixedFee: 2000 }
  const products: Product[] = [
    mk('Hoodie Fleece Navy', 'Tokopedia', { price: 189000, discount: 10000, cost: 98000, packaging: 3000, ads: 8000, target: 30000, ...toped }, 150),
    mk('Kemeja Linen', 'Lazada', { price: 159000, discount: 0, cost: 92000, packaging: 2500, ads: 5000, target: 25000, ...lazada }, 120),
    mk('Celana Chino', 'Tokopedia', { price: 175000, discount: 0, cost: 112000, packaging: 3000, ads: 9000, target: 25000, ...toped }, 100),
    mk('Kaos Polos Hitam M', 'Shopee', { price: 50000, discount: 0, cost: 28000, packaging: 1000, ads: 2000, target: 10000, ...shopee }, 170),
    mk('Kaus Kaki Ankle (3 pasang)', 'Shopee', { price: 29000, discount: 0, cost: 15500, packaging: 800, ads: 1200, target: 5000, ...shopee }, 90),
    mk('Topi Baseball', 'TikTok Shop', { price: 65000, discount: 5000, cost: 38000, packaging: 1000, ads: 6500, target: 8000, ...tiktok }, 60),
    mk('Masker Kain', 'TikTok Shop', { price: 15000, discount: 0, cost: 9000, packaging: 500, ads: 2500, target: 2000, ...tiktok }, 45),
    mk('Tote Bag Kanvas', 'Shopee', { price: 37000, discount: 0, cost: 28500, packaging: 1000, ads: 1500, target: 5000, ...shopee }, 70),
  ]
  // Riwayat 6 bulan: margin rata-rata turun perlahan, tarif Shopee naik 2 jam lalu.
  const history: HistoryEntry[] = []
  const monthlyMargins = [14.1, 13.6, 15.2, 13.8, 12.9]
  monthlyMargins.forEach((m, i) => {
    const d = new Date(now)
    d.setDate(10)
    d.setMonth(d.getMonth() - (5 - i))
    history.push({ id: uid(), at: d.toISOString(), kind: 'update', title: 'Ringkasan perhitungan', detail: 'Perhitungan ulang produk bulan ini', margin: m })
  })
  const oldShopee = { adminPct: 8, programPct: 4, fixedFee: 1250 }
  const withOld = { products: products.map((p) => (p.platform === 'Shopee' ? { ...p, ...oldShopee } : p)), fees: { Shopee: oldShopee, Tokopedia: toped, 'TikTok Shop': tiktok, Lazada: lazada }, history }
  const applied = applyFeeChange(withOld, 'Shopee', shopee).data
  const at = (h: number) => new Date(now - h * 3600000).toISOString()
  applied.history = applied.history.map((h) => ({ ...h, at: h.at > new Date(now - 60000).toISOString() ? at(2) : h.at }))
  const hoodie = products[0]
  applied.history.splice(4, 0, historyFor(hoodie, 'update', hoodie.name, 'Iklan per unit diperbarui', at(26)), historyFor(products[4], 'duplicate', products[4].name, 'Diduplikasi dari Kaos Polos', at(72)))
  applied.history.sort((a, b) => b.at.localeCompare(a.at))
  return applied
}
