import { AnimatePresence, motion } from 'framer-motion'
import { Copy, Lightbulb, Pencil, Trash2, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { breakEven, PLATFORM_COLOR } from '../lib/analytics'
import { calculate } from '../lib/calc'
import { lockScroll } from '../lib/smoothScroll'
import { dateShort, percent, relativeTime, rupiah } from '../lib/format'
import type { HistoryEntry, Product } from '../lib/types'
import { Button, CountUp, IconButton, StatusPill, cx, toneText } from './ui'

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[26px] font-bold tracking-[-0.03em] text-ink sm:text-[28px]">{title}</h1>
        {sub && <p className="mt-1 text-[14px] font-medium text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function PlatformDot({ platform, className }: { platform: Product['platform']; className?: string }) {
  return <i className={cx('inline-block h-2 w-2 shrink-0 rounded-full', className)} style={{ background: PLATFORM_COLOR[platform] }} aria-hidden />
}

export function Thumb({ name, i }: { name: string; i: number }) {
  return <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-[13px] text-[15px] font-bold', i % 2 ? 'bg-cream text-warn' : 'bg-ice text-brand')}>{name.trim()[0]?.toUpperCase() ?? '?'}</span>
}

function useIsWide() {
  const q = '(min-width: 640px)'
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}

/** Panel samping (desktop) / bottom sheet (mobile). */
export function Drawer({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const wide = useIsWide()
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    lockScroll(true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      lockScroll(false)
    }
  }, [open, onClose])
  const from = wide ? { x: '105%' } : { y: '100%' }
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[55]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-navy/25 backdrop-blur-[3px]" onClick={onClose} aria-hidden />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={from}
            animate={{ x: 0, y: 0 }}
            exit={from}
            transition={{ type: 'spring', stiffness: 300, damping: 32 }}
            className="absolute inset-x-0 bottom-0 max-h-[90dvh] overflow-y-auto rounded-t-[32px] bg-white p-6 shadow-[-20px_0_60px_-20px_rgb(20_43_77/0.35)] sm:inset-y-3 sm:left-auto sm:right-3 sm:max-h-none sm:w-[440px] sm:rounded-[32px] sm:p-7"
          >
            {children}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Breakdown({ p }: { p: Product }) {
  const r = calculate(p)
  const rows: [string, number, boolean?][] = [
    ['Harga jual', p.price],
    ['Diskon / voucher toko', -p.discount],
    ['Harga setelah diskon', r.priceAfterDiscount, true],
    [`Biaya admin ${percent(p.adminPct).replace(',0', '')}`, -r.adminFee],
    [`Biaya program ${percent(p.programPct).replace(',0', '')}`, -r.programFee],
    ['Biaya tetap per pesanan', -p.fixedFee],
    ['Total potongan marketplace', -r.marketplaceTotal, true],
    ['Dana diterima', r.received, true],
    ['Modal per unit', -p.cost],
    ['Kemasan per unit', -p.packaging],
    ['Iklan per unit', -p.ads],
    ['Total modal & biaya operasional', -r.operationalTotal, true],
  ]
  return (
    <div className="space-y-2.5 text-[13px]">
      {rows.map(([l, v, b]) => (
        <div key={l} className={cx('flex items-center justify-between gap-3', !b && 'pl-3')}>
          <span className={b ? 'font-semibold text-ink' : 'text-muted'}>{l}</span>
          <span className={cx('tabular shrink-0', b ? 'font-bold' : 'font-medium', v < 0 && b ? 'text-bad' : b ? 'text-ink' : 'text-muted')}>{v < 0 ? `−${rupiah(-v)}` : rupiah(v)}</span>
        </div>
      ))}
    </div>
  )
}

export function ProductDetail({ p, history, onEdit, onDuplicate, onDelete, onClose }: { p: Product; history: HistoryEntry[]; onEdit: () => void; onDuplicate: () => void; onDelete: () => void; onClose: () => void }) {
  const r = calculate(p)
  const be = breakEven(p)
  const hist = history.filter((h) => h.productId === p.id).slice(0, 4)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[22px] font-bold tracking-tight">{p.name}</h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-muted">
            <StatusPill status={r.status} />
            <span className="flex items-center gap-1.5">
              <PlatformDot platform={p.platform} /> {p.platform} · diperbarui {relativeTime(p.updatedAt)}
            </span>
          </div>
        </div>
        <IconButton label="Tutup detail" onClick={onClose} className="bg-canvas">
          <X size={18} />
        </IconButton>
      </div>
      <div className={cx('rounded-[24px] p-5', r.status === 'loss' ? 'mesh-loss' : 'mesh-card')}>
        <p className="text-[13px] font-semibold text-navy">Untung bersih per unit</p>
        <p className={cx('mt-1 text-[38px] font-bold tracking-[-0.04em]', toneText(r.status))}>
          <CountUp value={r.profit} />
        </p>
        <p className="text-[12px] text-navy/80">Margin {percent(r.margin)} dari harga jual</p>
      </div>
      <Breakdown p={p} />
      {(r.status !== 'profitable' || p.target > 0) && (
        <div className="flex gap-3 rounded-[20px] bg-navy p-4 text-white">
          <Lightbulb size={18} className="mt-0.5 shrink-0 text-gold" />
          <div className="text-[13px] leading-relaxed">
            {r.status === 'loss' && be && <p className="text-[14px] font-bold">Naikkan harga ke {rupiah(be)} agar impas.</p>}
            {r.minPrice != null && p.target > 0 && (
              <p className={r.status === 'loss' ? 'text-[#C9D6EA]' : 'font-semibold'}>
                Harga minimum untuk target {rupiah(p.target)}: {rupiah(r.minPrice)}
                {r.minPrice > p.price ? ` (+${rupiah(r.minPrice - p.price)} dari harga kini)` : ' — target sudah tercapai.'}
              </p>
            )}
          </div>
        </div>
      )}
      {hist.length > 0 && (
        <div className="rounded-[20px] bg-canvas p-4">
          <p className="mb-3 text-[13px] font-bold">Riwayat perhitungan</p>
          <ul className="space-y-3">
            {hist.map((h) => (
              <li key={h.id} className="flex items-center gap-3 text-[12px]">
                <i className={cx('h-2 w-2 shrink-0 rounded-full', (h.profit ?? 0) < 0 ? 'bg-bad' : 'bg-good')} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{h.detail}</span>
                  <span className="text-muted">{dateShort(h.at)}</span>
                </span>
                {h.profit != null && <span className={cx('tabular font-bold', h.profit < 0 ? 'text-bad' : 'text-good')}>{rupiah(h.profit, { sign: true })}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex gap-2">
        <Button block onClick={onEdit} icon={<Pencil size={16} />}>
          Edit di Kalkulator
        </Button>
        <IconButton label="Duplikasi produk" onClick={onDuplicate} className="h-12 w-12 bg-canvas">
          <Copy size={17} />
        </IconButton>
        <IconButton label="Hapus produk" onClick={onDelete} className="h-12 w-12 bg-bad-soft text-bad hover:bg-bad-soft hover:text-bad">
          <Trash2 size={17} />
        </IconButton>
      </div>
    </div>
  )
}

export const chartTooltip = {
  contentStyle: { borderRadius: 16, border: 'none', boxShadow: '0 12px 30px -8px rgb(20 43 77 / 0.25)', fontFamily: 'Plus Jakarta Sans', fontSize: 12, padding: '10px 12px' },
  labelStyle: { fontWeight: 700, color: '#0F1B2D', marginBottom: 4 },
  cursor: { fill: 'rgba(37, 99, 235, 0.06)' },
}
export const axisProps = { tick: { fill: '#5B6B82', fontSize: 11, fontFamily: 'Plus Jakarta Sans' }, axisLine: false, tickLine: false } as const
