import { motion } from 'framer-motion'
import { ArrowDownRight, Calculator, ChartNoAxesColumn, Copy, Download, Gauge, Package, Pencil, Percent, Plus, RefreshCcw, Trash2, TrendingDown, Trophy, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar as RBar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader, axisProps, chartTooltip } from '../../components/app'
import { Bar, Button, Card, CardHead, CountUp, EASE, EmptyState, Segmented, Stagger, cx, staggerItem } from '../../components/ui'
import { marginBuckets, monthlyTrend, rows, summary, type Row } from '../../lib/analytics'
import { useReportExport } from '../../lib/useReportExport'
import { compactRupiah, percent, relativeTime, rupiah } from '../../lib/format'
import { useApp } from '../../state/app'

function greeting() {
  const h = new Date().getHours()
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'
}

const HIST_ICON = { create: Plus, update: Pencil, duplicate: Copy, delete: Trash2, fee: RefreshCcw }

export default function Overview() {
  const { user, data } = useApp()
  const nav = useNavigate()
  const list = useMemo(() => rows(data.products), [data.products])
  const s = useMemo(() => summary(list), [list])
  const trend = useMemo(() => monthlyTrend(data.history, list), [data.history, list])
  const buckets = useMemo(() => marginBuckets(list), [list])
  const [trendMode, setTrendMode] = useState<'margin' | 'profit'>('margin')
  const report = useReportExport()
  const firstName = user?.name.split(' ')[0] ?? ''

  // Dampak perubahan tarif terakhir (untuk ditampilkan di kartu utama).
  const lastFee = data.history.find((h) => h.kind === 'fee' && !h.productId)
  const feeDelta = useMemo(() => {
    if (!lastFee) return null
    const affected = data.history.filter((h) => h.kind === 'fee' && h.productId && h.at === lastFee.at)
    if (!affected.length) return null
    const delta = affected.reduce((s, a) => s + ((a.profit ?? 0) - (a.before ?? a.profit ?? 0)), 0)
    return { delta, title: lastFee.title }
  }, [data.history, lastFee])

  if (!list.length)
    return (
      <>
        <PageHeader title={`${greeting()}, ${firstName}`} sub="Belum ada produk tersimpan." />
        <Card>
          <EmptyState icon={<Calculator size={24} />} title="Hitung produk pertama Anda" text="Masukkan harga jual, modal, dan potongan marketplace. Hasilnya muncul real-time dan bisa disimpan." action={<Button onClick={() => nav('/app/kalkulator')} icon={<Plus size={16} />}>Hitung Produk Baru</Button>} />
        </Card>
      </>
    )

  const maxAbs = Math.max(...list.map((x) => Math.abs(x.r.profit)), 1)
  const lowest = [...list].filter((x) => x.r.profit >= 0).sort((a, b) => a.r.profit - b.r.profit)[0]

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${firstName}`}
        sub={`Ringkasan untung ${s.n} produk di ${new Set(data.products.map((p) => p.platform)).size} marketplace`}
        actions={
          <Button onClick={() => nav('/app/kalkulator')} icon={<Plus size={16} />}>
            Hitung Produk Baru
          </Button>
        }
      />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card className="mesh-card flex flex-col gap-3 p-6 sm:p-7">
          <p className="text-[14px] font-medium text-navy">Total potensi untung (1 unit tiap produk)</p>
          <p className={cx('text-[40px] font-bold leading-none tracking-[-0.045em] sm:text-[52px]', s.totalProfit < 0 && 'text-bad')}>
            <CountUp value={s.totalProfit} />
          </p>
          <div className="flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gold px-3 py-1.5 text-[12px] font-bold">
              <ChartNoAxesColumn size={13} /> Margin rata-rata {percent(s.avgMargin)}
            </span>
            {feeDelta && feeDelta.delta !== 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1.5 text-[12px] font-semibold">
                <ArrowDownRight size={13} className={feeDelta.delta < 0 ? 'text-bad' : 'rotate-180 text-good'} />
                {rupiah(feeDelta.delta, { sign: true })} setelah {feeDelta.title.charAt(0).toLowerCase() + feeDelta.title.slice(1)}
              </span>
            )}
          </div>
          <div className="min-h-4 flex-1" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button block onClick={() => nav('/app/produk?status=loss')} icon={<TrendingDown size={16} />} disabled={!s.loss.length}>
              {s.loss.length ? `Lihat ${s.loss.length} produk rugi` : 'Tidak ada produk rugi'}
            </Button>
            <Button block variant="light" onClick={() => report.run(data.products)} disabled={report.busy} icon={<Download size={16} />}>
              {report.busy ? 'Menyusun laporan…' : 'Unduh Laporan Excel'}
            </Button>
          </div>
        </Card>
        <Stagger className="grid grid-cols-2 gap-3 sm:gap-5">
          {[
            { l: 'Total Produk', v: <CountUp value={s.n} format="int" />, d: `${s.profitable.length} profitable`, Icon: Package, bg: 'bg-ice text-brand', dc: 'text-good' },
            { l: 'Total Potensi Keuntungan', v: <CountUp value={s.totalProfit} />, d: 'per 1 unit tiap produk', Icon: Wallet, bg: 'bg-cream text-warn', dc: 'text-muted' },
            { l: 'Rata-rata Profit Margin', v: <CountUp value={s.avgMargin} format="percent" />, d: s.avgMargin < 10 ? 'di bawah ambang sehat 10%' : 'di atas ambang sehat 10%', Icon: Percent, bg: 'bg-good-soft text-good', dc: s.avgMargin < 10 ? 'text-warn' : 'text-good' },
            { l: 'Produk Merugi', v: <CountUp value={s.loss.length} format="int" />, d: s.loss.length ? s.loss.map((x) => x.p.name.split(' ').slice(0, 2).join(' ')).join(', ') : 'Semua produk untung', Icon: TrendingDown, bg: 'bg-bad-soft text-bad', dc: s.loss.length ? 'text-bad' : 'text-good' },
          ].map((m) => (
            <Card key={m.l} lift variants={staggerItem} className="flex min-w-0 flex-col gap-3 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-[12px] font-medium text-muted sm:text-[13px]">{m.l}</p>
                <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-xl', m.bg)}>
                  <m.Icon size={16} />
                </span>
              </div>
              <p className="truncate text-[22px] font-bold tracking-tight sm:text-[28px]">{m.v}</p>
              <p className={cx('truncate text-[12px] font-medium', m.dc)}>{m.d}</p>
            </Card>
          ))}
        </Stagger>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-5 sm:p-6">
          <CardHead
            title="Grafik keuntungan per bulan"
            sub={trendMode === 'margin' ? 'Rata-rata margin dari riwayat perhitungan' : 'Jumlah untung per unit dari perhitungan bulan itu'}
            right={<Segmented id="trend" size="sm" value={trendMode} onChange={setTrendMode} options={[{ value: 'margin', label: 'Margin' }, { value: 'profit', label: 'Untung' }]} />}
          />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 10, right: 0, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#EEF2F7" />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={(v) => (trendMode === 'margin' ? `${v}%` : compactRupiah(v))} />
                <Tooltip {...chartTooltip} formatter={(v: number) => [trendMode === 'margin' ? percent(v) : rupiah(v), trendMode === 'margin' ? 'Margin rata-rata' : 'Untung']} />
                <defs>
                  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFB84D" />
                    <stop offset="100%" stopColor="#FFE2A8" />
                  </linearGradient>
                </defs>
                <RBar dataKey={trendMode} radius={[10, 10, 4, 4]} maxBarSize={56} animationDuration={800}>
                  {trend.map((_, i) => (
                    <Cell key={i} fill={i === trend.length - 1 ? 'url(#gold)' : '#FFE9C2'} />
                  ))}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5 sm:p-6">
          <CardHead title="Distribusi profit margin" sub={`${s.n} produk`} />
          <div className="flex items-center gap-5">
            <div className="relative h-40 w-40 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={buckets.filter((b) => b.count)} dataKey="count" nameKey="name" innerRadius="68%" outerRadius="100%" paddingAngle={2} stroke="none" startAngle={90} endAngle={-270} animationDuration={900}>
                    {buckets.filter((b) => b.count).map((b) => (
                      <Cell key={b.name} fill={b.color} />
                    ))}
                  </Pie>
                  <Tooltip {...chartTooltip} formatter={(v: number, n: string) => [`${v} produk`, n]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="text-[20px] font-bold">{percent(s.avgMargin)}</p>
                  <p className="text-[11px] text-muted">rata-rata</p>
                </div>
              </div>
            </div>
            <ul className="flex-1 space-y-3">
              {buckets.map((b) => (
                <li key={b.name} className="flex items-center gap-2 text-[13px]">
                  <i className="h-2 w-2 rounded-full" style={{ background: b.color }} />
                  <span className="flex-1 text-muted">{b.name}</span>
                  <b>{b.count}</b>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <RevenueCost rows={s.sorted} onOpen={(id) => nav(`/app/produk?id=${id}`)} />

      <div className="mt-5 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-5 sm:p-6">
          <CardHead title="Perbandingan untung per produk" sub="Untung bersih per unit" />
          <ul className="space-y-3.5">
            {s.sorted.map((x) => (
              <li key={x.p.id}>
                <button type="button" onClick={() => nav(`/app/produk?id=${x.p.id}`)} className="group grid w-full grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-center gap-3 text-left sm:grid-cols-[180px_1fr_96px]">
                  <span className="truncate text-[13px] font-semibold group-hover:text-brand">{x.p.name}</span>
                  <Bar value={x.r.profit} max={maxAbs} color={x.r.profit < 0 ? '#DC4545' : x.r.status === 'low' ? '#FFB84D' : 'linear-gradient(90deg,#2563EB,#7FA4EE)'} />
                  <span className={cx('tabular text-right text-[13px] font-bold', x.r.profit < 0 && 'text-bad')}>{rupiah(x.r.profit)}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="p-5 sm:p-6">
          <CardHead title="Sorotan produk" />
          <div className="space-y-2.5">
            {[
              s.best && { l: 'Paling menguntungkan', x: s.best, Icon: Trophy, cls: 'bg-good-soft text-good', vc: 'text-good' },
              lowest && lowest !== s.best && { l: 'Untung terendah', x: lowest, Icon: Gauge, cls: 'bg-warn-soft text-warn', vc: 'text-warn' },
              ...s.loss.map((x) => ({ l: 'Merugi', x, Icon: TrendingDown, cls: 'bg-bad-soft text-bad', vc: 'text-bad' })),
            ]
              .filter(Boolean)
              .map((h) => {
                const it = h as { l: string; x: (typeof list)[number]; Icon: typeof Trophy; cls: string; vc: string }
                return (
                  <motion.button key={it.l + it.x.p.id} whileHover={{ x: 2 }} type="button" onClick={() => nav(`/app/produk?id=${it.x.p.id}`)} className="flex w-full items-center gap-3 rounded-[18px] bg-canvas p-3 text-left">
                    <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-[13px]', it.cls)}>
                      <it.Icon size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11px] font-semibold text-muted">{it.l}</span>
                      <span className="block truncate text-[14px] font-bold">{it.x.p.name}</span>
                      <span className={cx('tabular block text-[12px] font-semibold', it.vc)}>
                        {rupiah(it.x.r.profit, { sign: true })} · {percent(it.x.r.margin)}
                      </span>
                    </span>
                  </motion.button>
                )
              })}
          </div>
          <div className="mt-5 flex items-center justify-between">
            <p className="text-[13px] font-bold">Aktivitas perhitungan terakhir</p>
            <button type="button" onClick={() => nav('/app/riwayat')} className="text-[12px] font-semibold text-brand hover:underline">
              Semua
            </button>
          </div>
          <ul className="mt-3 space-y-3">
            {data.history.filter((h) => h.kind !== 'fee' || !h.productId).slice(0, 4).map((h) => {
              const I = HIST_ICON[h.kind]
              return (
                <li key={h.id} className="flex items-center gap-2.5 text-[12px]">
                  <I size={14} className="shrink-0 text-brand" />
                  <span className="min-w-0 flex-1 truncate">
                    <b className="font-semibold">{h.title}</b> <span className="text-muted">· {h.detail}</span>
                  </span>
                  <span className="shrink-0 text-muted">{relativeTime(h.at)}</span>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
    </>
  )
}

/* ---------- Grafik pendapatan & biaya ---------- */

const SEGMENTS = [
  { key: 'ops', label: 'Modal & operasional', bg: 'linear-gradient(90deg,#142B4D 0%,#2563EB 100%)', dot: '#2563EB' },
  { key: 'mp', label: 'Potongan marketplace', bg: 'linear-gradient(90deg,#F59E0B 0%,#FFD27A 100%)', dot: '#F5A524' },
  { key: 'disc', label: 'Diskon toko', bg: 'linear-gradient(90deg,#E25C7A 0%,#F7A8B8 100%)', dot: '#E8728C' },
  { key: 'profit', label: 'Untung bersih', bg: 'linear-gradient(90deg,#16834A 0%,#4ADE80 100%)', dot: '#22A55A' },
] as const
type SegKey = (typeof SEGMENTS)[number]['key']

function RevenueCost({ rows: list, onOpen }: { rows: Row[]; onOpen: (id: string) => void }) {
  const [active, setActive] = useState<SegKey | null>(null)
  const data = list.map((x) => {
    const v: Record<SegKey, number> = {
      ops: Math.round(x.r.operationalTotal),
      mp: Math.round(x.r.marketplaceTotal),
      disc: x.p.discount,
      profit: Math.max(0, Math.round(x.r.profit)),
    }
    const cost = v.ops + v.mp + v.disc
    return { x, v, cost, loss: x.r.profit < 0 ? Math.round(-x.r.profit) : 0 }
  })
  // Skala bersama: harga jual atau total biaya terbesar (produk rugi melewati garis harga).
  const scale = Math.max(...data.map((d) => Math.max(d.x.p.price, d.cost)), 1)
  const totals = data.reduce(
    (t, d) => ({ revenue: t.revenue + d.x.p.price, cost: t.cost + d.cost, profit: t.profit + Math.round(d.x.r.profit) }),
    { revenue: 0, cost: 0, profit: 0 },
  )

  return (
    <Card className="mt-5 overflow-hidden p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[17px] font-bold tracking-tight">Grafik pendapatan dan biaya</h2>
          <p className="mt-0.5 text-[13px] text-muted">Ke mana harga jual setiap produk pergi, per unit terjual</p>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:flex sm:gap-2.5">
          {[
            { l: 'Pendapatan', v: totals.revenue, c: 'from-[#EAF2FF] to-[#DCEBFF] text-navy' },
            { l: 'Total biaya', v: totals.cost, c: 'from-[#FFF6E0] to-[#FFEBC2] text-[#8A5200]' },
            { l: 'Untung', v: totals.profit, c: totals.profit < 0 ? 'from-[#FFE8E8] to-[#FFD4D4] text-bad' : 'from-[#E4F7EC] to-[#CBEFD9] text-good' },
          ].map((t) => (
            <div key={t.l} className={cx('min-w-0 rounded-2xl bg-gradient-to-br px-3 py-2 sm:px-4', t.c)}>
              <p className="truncate text-[11px] font-semibold opacity-75">{t.l}</p>
              <p className="tabular truncate text-[14px] font-bold sm:text-[15px]">{compactRupiah(t.v)}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Legenda: ketuk untuk menyorot satu jenis biaya */}
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Sorot komponen">
        {SEGMENTS.map((s) => (
          <button
            key={s.key}
            type="button"
            aria-pressed={active === s.key}
            onClick={() => setActive((a) => (a === s.key ? null : s.key))}
            className={cx(
              'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[12px] font-semibold ring-1 transition',
              active === s.key ? 'bg-ink text-white ring-ink' : 'bg-white text-ink/80 ring-line hover:bg-canvas',
            )}
          >
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.bg }} />
            {s.label}
          </button>
        ))}
      </div>

      <ul className="mt-5 flex flex-col gap-4">
        {data.map((d, i) => {
          const pricePct = (d.x.p.price / scale) * 100
          return (
            <li key={d.x.p.id}>
              <button type="button" onClick={() => onOpen(d.x.p.id)} className="group block w-full text-left" aria-label={`${d.x.p.name}: harga ${rupiah(d.x.p.price)}, untung ${rupiah(d.x.r.profit, { sign: true })}`}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate text-[13px] font-semibold group-hover:text-brand sm:text-[14px]">{d.x.p.name}</span>
                  <span className="tabular shrink-0 text-[12px] text-muted sm:text-[13px]">
                    {rupiah(d.x.p.price)} ·{' '}
                    <b className={d.x.r.profit < 0 ? 'text-bad' : d.x.r.status === 'low' ? 'text-warn' : 'text-good'}>{rupiah(d.x.r.profit, { sign: true })}</b>
                  </span>
                </span>
                <span className="relative mt-2 block h-3.5 rounded-full bg-[#EEF2F8]">
                  <motion.span className="absolute inset-y-0 left-0 flex origin-left overflow-hidden rounded-full" style={{ width: `${(Math.max(d.x.p.price, d.cost) / scale) * 100}%` }} initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.05 * i, ease: EASE }}>
                    {SEGMENTS.map((s) => {
                      const val = d.v[s.key]
                      if (!val) return null
                      const total = Math.max(d.x.p.price, d.cost)
                      return (
                        <span
                          key={s.key}
                          title={`${s.label}: ${rupiah(val)}`}
                          className={cx('h-full shrink-0 transition-opacity', active && active !== s.key && 'opacity-20')}
                          style={{ background: s.bg, width: `${(val / total) * 100}%` }}
                        />
                      )
                    })}
                  </motion.span>
                  {/* Garis harga jual: biaya di kanan garis berarti rugi */}
                  {d.loss > 0 && <span className="absolute -inset-y-1 w-0.5 rounded-full bg-bad" style={{ left: `calc(${pricePct}% - 1px)` }} aria-hidden />}
                </span>
                {d.loss > 0 && <span className="mt-1 block text-right text-[11px] font-semibold text-bad">Biaya melewati harga jual sebesar {rupiah(d.loss)}</span>}
              </button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
