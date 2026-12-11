import { AnimatePresence, motion } from 'framer-motion'
import { BarChart3, Calculator, ChevronsLeft, Cloud, CloudOff, History, House, LayoutDashboard, LoaderCircle, LogOut, MonitorSmartphone, MoreHorizontal, Package, Percent, Settings, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { useKeyboardOpen } from '../lib/useKeyboardOpen'
import { useApp, type SyncState } from '../state/app'
import { ScrollTop } from './ScrollTop'
import { Logo, Modal, cx } from './ui'

export const NAV = [
  { to: '/app/overview', label: 'Overview', Icon: LayoutDashboard },
  { to: '/app/kalkulator', label: 'Kalkulator Keuntungan', Icon: Calculator },
  { to: '/app/produk', label: 'Daftar Produk', Icon: Package },
  { to: '/app/analisis', label: 'Analisis Keuntungan', Icon: BarChart3 },
  { to: '/app/tarif', label: 'Tarif Marketplace', Icon: Percent },
  { to: '/app/riwayat', label: 'Riwayat Perhitungan', Icon: History },
  { to: '/app/akun', label: 'Pengaturan Akun', Icon: Settings },
]

const TABS = [
  { to: '/app/overview', label: 'Beranda', Icon: House },
  { to: '/app/kalkulator', label: 'Hitung', Icon: Calculator },
  { to: '/app/produk', label: 'Produk', Icon: Package },
  { to: '/app/analisis', label: 'Analisis', Icon: BarChart3 },
]

function initials(name: string) {
  return name.replace(/\(.*?\)/g, ' ').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join('') || 'SU'
}

const SYNC: Record<SyncState, { label: string; Icon: typeof Cloud; tone: string }> = {
  saved: { label: 'Tersimpan di cloud', Icon: Cloud, tone: 'text-good' },
  saving: { label: 'Menyimpan…', Icon: LoaderCircle, tone: 'text-brand' },
  offline: { label: 'Offline · tersimpan di perangkat', Icon: CloudOff, tone: 'text-warn' },
  error: { label: 'Gagal menyimpan · dicoba lagi', Icon: CloudOff, tone: 'text-bad' },
  demo: { label: 'Mode demo · tidak disimpan', Icon: MonitorSmartphone, tone: 'text-muted' },
}

/** Status penyimpanan data ke database. */
function SyncBadge({ sync, iconOnly }: { sync: SyncState; iconOnly?: boolean }) {
  const { label, Icon, tone } = SYNC[sync]
  return (
    <span role="status" aria-live="polite" title={label} className={cx('inline-flex min-w-0 items-center gap-1.5 text-[11.5px] font-semibold', tone)}>
      <Icon size={iconOnly ? 18 : 13} className={cx('shrink-0', sync === 'saving' && 'animate-spin')} aria-hidden />
      <span className={iconOnly ? 'sr-only' : 'truncate'}>{label}</span>
    </span>
  )
}

export default function AppShell() {
  const { user, logout, sync } = useApp()
  const nav = useNavigate()
  const loc = useLocation()
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('su:ui:collapsed') === '1'
    } catch {
      return false
    }
  })
  const [more, setMore] = useState(false)
  const outlet = useOutlet()
  const kbd = useKeyboardOpen()
  useEffect(() => {
    try {
      localStorage.setItem('su:ui:collapsed', collapsed ? '1' : '0')
    } catch {
      /* noop */
    }
  }, [collapsed])
  useEffect(() => setMore(false), [loc.pathname])
  // Di HP yang scroll adalah <main>, jadi kembalikan ke atas saat pindah halaman.
  const mainRef = useRef<HTMLElement>(null)
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 })
  }, [loc.pathname])
  // Kunci "pantulan" scroll dokumen di HP selama shell aplikasi tampil.
  useEffect(() => {
    document.documentElement.classList.add('app-shell')
    return () => document.documentElement.classList.remove('app-shell')
  }, [])
  if (!user) return null
  const doLogout = () => {
    logout()
    nav('/masuk')
  }
  const moreActive = ['/app/tarif', '/app/riwayat', '/app/akun'].includes(loc.pathname)

  return (
    // HP: shell setinggi layar, hanya <main> yang scroll; header & navigasi bawah ada di alur
    // layout (bukan position: fixed) sehingga tidak bisa "nyangkut" saat scroll di iOS Safari.
    // Desktop (lg): halaman scroll biasa, sidebar sticky.
    <div className="flex h-dvh flex-col overflow-hidden lg:h-auto lg:min-h-dvh lg:flex-row lg:overflow-visible">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Lewati ke konten
      </a>
      {/* Sidebar desktop */}
      <motion.aside
        animate={{ width: collapsed ? 88 : 272 }}
        transition={{ type: 'spring', stiffness: 300, damping: 32 }}
        className="glass sticky top-0 hidden h-dvh shrink-0 flex-col overflow-hidden border-y-0 border-l-0 px-4 py-6 lg:flex"
      >
        <div className="mb-6 flex items-center justify-between px-2">
          <NavLink to="/" aria-label="Beranda Sisa Untung" className={cx(collapsed && 'w-10 overflow-hidden')}>
            <Logo />
          </NavLink>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Navigasi utama">
          {NAV.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} title={collapsed ? label : undefined} className="relative">
              {({ isActive }) => (
                <span className={cx('relative flex h-11 items-center gap-3 rounded-2xl px-3 text-[14px] transition-colors', isActive ? 'font-semibold text-ink' : 'font-medium text-muted hover:bg-white/60 hover:text-ink')}>
                  {isActive && <motion.span layoutId="side-active" transition={{ type: 'spring', stiffness: 380, damping: 32 }} className="absolute inset-0 rounded-2xl bg-white shadow-[0_4px_14px_rgb(20_43_77/0.08)]" />}
                  <Icon size={19} className={cx('relative shrink-0', isActive ? 'text-brand' : '')} />
                  <AnimatePresence initial={false}>
                    {!collapsed && (
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="relative whitespace-nowrap">
                        {label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="flex-1" />
        <div className={cx('flex items-center gap-3 px-1', collapsed && 'flex-col')}>
          <NavLink to="/app/akun" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy text-[13px] font-bold text-white" aria-label="Pengaturan akun">
            {initials(user.name)}
          </NavLink>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-ink">{user.name}</p>
              <p className="truncate text-[12px] text-muted">{user.shop || user.email}</p>
              <SyncBadge sync={sync} />
            </div>
          )}
          <button type="button" onClick={doLogout} aria-label="Keluar" title="Keluar" className="grid h-10 w-10 place-items-center rounded-full text-muted transition hover:bg-white hover:text-bad">
            <LogOut size={18} />
          </button>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
          aria-expanded={!collapsed}
          className="mt-3 flex h-10 items-center justify-center gap-2 rounded-2xl text-[12px] font-semibold text-muted transition hover:bg-white/70 hover:text-ink"
        >
          <motion.span animate={{ rotate: collapsed ? 180 : 0 }}>
            <ChevronsLeft size={16} />
          </motion.span>
          {!collapsed && 'Ciutkan'}
        </button>
      </motion.aside>

      {/* Header mobile */}
      <header className="relative z-40 flex h-16 shrink-0 items-center justify-between border-b border-white/90 bg-white/80 px-4 lg:hidden">
        <NavLink to="/app/overview" aria-label="Overview">
          <Logo />
        </NavLink>
        <div className="flex items-center gap-3">
          <SyncBadge sync={sync} iconOnly />
          <NavLink to="/app/akun" className="grid h-10 w-10 place-items-center rounded-full bg-navy text-[13px] font-bold text-white" aria-label="Pengaturan akun">
            {initials(user.name)}
          </NavLink>
        </div>
      </header>

      <main
        id="main"
        ref={mainRef}
        className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-5 sm:px-6 lg:overflow-visible lg:px-9 lg:pb-12 lg:pt-8"
      >
        <div className="mx-auto max-w-[1240px]">
          {/* Transisi masuk saja: tanpa menunggu animasi keluar, jadi pindah halaman cepat tidak pernah menyisakan layar kosong. */}
          <div key={loc.pathname}>{outlet}</div>
        </div>
      </main>

      {/* Bottom nav mobile */}
      <nav
        aria-label="Navigasi bawah"
        aria-hidden={kbd || undefined}
        className={cx('relative z-40 shrink-0 px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 lg:hidden', kbd && 'hidden')}
      >
        {/* HP: menempel di atas navigasi bawah (bukan position: fixed, aman di iOS). Di Kalkulator dinaikkan agar tidak menutupi bar hasil. */}
        <ScrollTop container={mainRef} className={cx('absolute bottom-full right-4 lg:hidden', loc.pathname === '/app/kalkulator' ? 'mb-[104px]' : 'mb-3')} />
        <div className="mx-auto flex max-w-[440px] justify-between rounded-[28px] border border-white bg-white/95 p-1.5 shadow-[0_8px_24px_-8px_rgb(20_43_77/0.25)]">
          {TABS.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className="relative flex-1">
              {({ isActive }) => (
                <span className={cx('relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px]', isActive ? 'font-bold text-brand' : 'font-medium text-muted')}>
                  {isActive && <motion.span layoutId="tab-active" transition={{ type: 'spring', stiffness: 380, damping: 30 }} className="absolute inset-0 rounded-[22px] bg-ice" />}
                  <Icon size={20} className="relative" />
                  <span className="relative">{label}</span>
                </span>
              )}
            </NavLink>
          ))}
          <button type="button" onClick={() => setMore(true)} className="relative flex-1" aria-haspopup="dialog" aria-expanded={more}>
            <span className={cx('relative flex h-14 flex-col items-center justify-center gap-0.5 rounded-[22px] text-[11px]', moreActive ? 'font-bold text-brand' : 'font-medium text-muted')}>
              {moreActive && <motion.span layoutId="tab-active" className="absolute inset-0 rounded-[22px] bg-ice" />}
              <MoreHorizontal size={20} className="relative" />
              <span className="relative">Lainnya</span>
            </span>
          </button>
        </div>
      </nav>

      {/* Desktop: halaman scroll biasa */}
      <ScrollTop className="fixed bottom-6 right-6 hidden lg:grid" />

      <Modal open={more} onClose={() => setMore(false)} title="Menu lainnya">
        <h2 className="mb-3 text-[18px] font-bold">Menu lainnya</h2>
        <div className="flex flex-col gap-1">
          {[NAV[4], NAV[5], NAV[6]].map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => cx('flex h-14 items-center gap-3 rounded-2xl px-4 text-[15px] font-semibold', isActive ? 'bg-ice text-brand' : 'text-ink hover:bg-canvas')}>
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
          <button type="button" onClick={doLogout} className="flex h-14 items-center gap-3 rounded-2xl px-4 text-[15px] font-semibold text-bad hover:bg-bad-soft">
            <LogOut size={20} /> Keluar
          </button>
          <p className="mt-2 flex items-center gap-2 px-4 text-[12px] text-muted">
            <UserRound size={14} /> {user.email}
          </p>
        </div>
      </Modal>
    </div>
  )
}
