import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Platform } from '../lib/calc'
import * as db from '../lib/storage'
import type { FeeChangeSummary, FeeSetting, Product, User, UserData } from '../lib/types'

type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>

/** Status penyimpanan ke database: demo = hanya di browser. */
export type SyncState = 'demo' | 'saved' | 'saving' | 'offline' | 'error'

interface AppState {
  user: User | null
  data: UserData
  /** true selama sesi dari server sedang diperiksa dan belum ada cache. */
  checking: boolean
  sync: SyncState
  register: (input: { name: string; shop: string; email: string; password: string }) => Promise<User>
  login: (email: string, password: string) => Promise<User>
  loginDemo: () => void
  logout: () => void
  saveProduct: (input: ProductInput, id?: string) => Product
  deleteProduct: (id: string) => Product | undefined
  restoreProduct: (p: Product) => void
  duplicateProduct: (id: string) => Product | undefined
  previewFees: (platform: Platform, fee: FeeSetting) => FeeChangeSummary
  applyFees: (platform: Platform, fee: FeeSetting) => FeeChangeSummary
  saveFeeOnly: (platform: Platform, fee: FeeSetting) => void
  updateProfile: (patch: { name: string; shop: string }) => Promise<void>
  deleteAccount: (password: string) => Promise<void>
  clearHistory: () => void
}

const Ctx = createContext<AppState | null>(null)

export function useApp() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useApp di luar AppProvider')
  return v
}

const SAVE_DELAY = 700

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => db.currentUser())
  const [data, setData] = useState<UserData>(() => (user ? db.loadData(user.id) : db.emptyData()))
  const [checking, setChecking] = useState(() => !db.currentUser())
  const [sync, setSync] = useState<SyncState>(() => (user?.demo ? 'demo' : user && db.isDirty(user.id) ? 'offline' : 'saved'))

  // Ref agar pengiriman tertunda selalu memakai data & pengguna terbaru.
  const latest = useRef<{ user: User | null; data: UserData }>({ user, data })
  const rev = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  const signedOut = useCallback(() => {
    window.clearTimeout(timer.current)
    latest.current = { user: null, data: db.emptyData() }
    setUser(null)
    setData(db.emptyData())
  }, [])

  /** Kirim perubahan yang belum tersimpan ke server. */
  const flush = useCallback(
    async (keepalive = false) => {
      window.clearTimeout(timer.current)
      const { user: u, data: d } = latest.current
      if (!u || u.demo || !db.isDirty(u.id)) return
      const r = rev.current
      setSync('saving')
      try {
        await db.pushData(d, { keepalive })
        // Bila ada perubahan baru selama mengirim, biarkan tetap "belum terkirim" untuk putaran berikutnya.
        if (rev.current === r) {
          db.markClean(u.id)
          setSync('saved')
        }
      } catch (e) {
        if (e instanceof db.AuthError && e.status === 401) {
          // Sesi habis: data tetap di cache (ditandai belum terkirim) dan dikirim setelah masuk lagi.
          db.forgetSession()
          signedOut()
          return
        }
        setSync(navigator.onLine ? 'error' : 'offline')
      }
    },
    [signedOut],
  )

  const enter = useCallback(
    (r: { user: User; data: UserData; needsPush?: boolean }) => {
      latest.current = { user: r.user, data: r.data }
      setUser(r.user)
      setData(r.data)
      setSync(r.user.demo ? 'demo' : 'saved')
      if (r.needsPush) void flush()
      return r.user
    },
    [flush],
  )

  // Simpan setiap perubahan: langsung ke cache, lalu ke database setelah jeda singkat.
  const commit = useCallback(
    (next: UserData) => {
      setData(next)
      const u = latest.current.user
      latest.current = { user: u, data: next }
      if (!u) return
      db.cacheData(u.id, next, !u.demo)
      if (u.demo) return
      rev.current++
      setSync('saving')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void flush(), SAVE_DELAY)
    },
    [flush],
  )

  // Saat aplikasi dibuka: cocokkan sesi & data dengan server.
  useEffect(() => {
    db.cleanupLegacySession()
    const cached = db.currentUser()
    if (cached?.demo) return setChecking(false)
    db.resume()
      .then((r) => {
        if (r) enter(r)
        else if (cached) signedOut()
      })
      .catch(() => cached && setSync('offline'))
      .finally(() => setChecking(false))
  }, [enter, signedOut])

  // Kirim ulang saat koneksi kembali; kirim sisa perubahan saat tab ditutup / disembunyikan.
  useEffect(() => {
    const online = () => void flush()
    const hide = () => {
      if (document.visibilityState === 'hidden') void flush(true)
    }
    window.addEventListener('online', online)
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('pagehide', hide)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [flush])

  // Sinkron antar tab browser (tab lain yang mengirim ke server).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (!e.key?.startsWith('su:') || e.key.startsWith('su:dirty:') || e.key.startsWith('su:ui:')) return
      const u = db.currentUser()
      const d = u ? db.loadData(u.id) : db.emptyData()
      latest.current = { user: u, data: d }
      setUser(u)
      setData(d)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo<AppState>(
    () => ({
      user,
      data,
      checking,
      sync,
      register: async (i) => enter(await db.register(i)),
      login: async (e, p) => enter(await db.login(e, p)),
      loginDemo: () => {
        enter(db.loginDemo())
      },
      logout: () => {
        if (!user) return
        db.forgetSession()
        const pending = flush()
        signedOut()
        void pending.finally(() => db.logout(user))
      },
      saveProduct: (input, id) => {
        const now = new Date().toISOString()
        const existing = id ? data.products.find((p) => p.id === id) : undefined
        const product: Product = existing ? { ...existing, ...input, updatedAt: now } : { ...input, id: db.uid(), createdAt: now, updatedAt: now }
        const products = existing ? data.products.map((p) => (p.id === id ? product : p)) : [product, ...data.products]
        const entry = db.historyFor(product, existing ? 'update' : 'create', product.name, existing ? 'Perhitungan diperbarui' : 'Produk baru disimpan', now)
        commit({ ...data, products, history: [entry, ...data.history].slice(0, 300) })
        return product
      },
      deleteProduct: (id) => {
        const p = data.products.find((x) => x.id === id)
        if (!p) return
        const entry = { ...db.historyFor(p, 'delete', p.name, 'Produk dihapus'), productId: undefined }
        commit({ ...data, products: data.products.filter((x) => x.id !== id), history: [entry, ...data.history].slice(0, 300) })
        return p
      },
      restoreProduct: (p) => {
        commit({ ...data, products: [p, ...data.products], history: [db.historyFor(p, 'create', p.name, 'Penghapusan dibatalkan'), ...data.history].slice(0, 300) })
      },
      duplicateProduct: (id) => {
        const p = data.products.find((x) => x.id === id)
        if (!p) return
        const now = new Date().toISOString()
        const copy: Product = { ...p, id: db.uid(), name: `${p.name} (salinan)`, createdAt: now, updatedAt: now }
        const idx = data.products.findIndex((x) => x.id === id)
        const products = [...data.products]
        products.splice(idx + 1, 0, copy)
        commit({ ...data, products, history: [db.historyFor(copy, 'duplicate', copy.name, `Diduplikasi dari ${p.name}`, now), ...data.history].slice(0, 300) })
        return copy
      },
      previewFees: (platform, fee) => db.applyFeeChange(data, platform, fee).summary,
      applyFees: (platform, fee) => {
        const r = db.applyFeeChange(data, platform, fee)
        commit(r.data)
        return r.summary
      },
      saveFeeOnly: (platform, fee) => commit({ ...data, fees: { ...data.fees, [platform]: fee } }),
      updateProfile: async (patch) => {
        if (!user) return
        if (user.demo) {
          const u = { ...user, name: patch.name.trim(), shop: patch.shop.trim() }
          db.cacheDemoUser(u)
          latest.current = { ...latest.current, user: u }
          setUser(u)
          return
        }
        const u = await db.updateProfile(patch)
        latest.current = { ...latest.current, user: u }
        setUser(u)
      },
      deleteAccount: async (password) => {
        if (!user) return
        window.clearTimeout(timer.current)
        await db.deleteAccount(user, password)
        signedOut()
      },
      clearHistory: () => commit({ ...data, history: [] }),
    }),
    [user, data, checking, sync, commit, enter, flush, signedOut],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
