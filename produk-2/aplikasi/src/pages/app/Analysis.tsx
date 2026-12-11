import { motion } from 'framer-motion'
import { CircleCheck, Info, Lightbulb, LineChart as LineIcon, Plus, TriangleAlert, TrendingDown } from 'lucide-react'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bar as RBar, BarChart, CartesianGrid, Cell, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader, PlatformDot, axisProps, chartTooltip } from '../../components/app'
import { Bar, Button, Card, CardHead, CountUp, EASE, EmptyState, Reveal, Stagger, cx, staggerItem } from '../../components/ui'
import { PLATFORM_COLOR, breakEven, byPlatform, insights, monthlyTrend, rows, summary, type Insight } from '../../lib/analytics'
import { LOW_MARGIN_THRESHOLD } from '../../lib/calc'
import { compactRupiah, percent, rupiah } from '../../lib/format'
import { useApp } from '../../state/app'

const TONE: Record<Insight['tone'], { icon: typeof Info; cls: string }> = {
  good: { icon: CircleCheck, cls: 'bg-good-soft text-good' },
  bad: { icon: TrendingDown, cls: 'bg-bad-soft text-bad' },
  warn: { icon: TriangleAlert, cls: 'bg-warn-soft text-warn' },
  info: { icon: Info, cls: 'bg-ice text-brand' },
}

export default function Analysis() {
  const { data } = useApp()
  const nav = useNavigate()
  const list = useMemo(() => rows(data.products), [data.products])
  const s = useMemo(() => summary(list), [list])
  const notes = useMemo(() => insights(list, data.history), [list, data.history])
  const plats = useMemo(() => byPlatform(list), [list])
  const trend = useMemo(() => monthlyTrend(data.history, list), [data.history, list])

  if (!list.length)
    return (
      <>
        <PageHeader title="Analisis keuntungan" />
        <Card>
          <EmptyState icon={<LineIcon size={24} />} title="Belum ada data untuk dianalisis" text="Simpan minimal satu produk dari kalkulator. Insight disusun dari angka produkmu sendiri." action={<Button icon={<Plus size={16} />} onClick={() => nav('/app/kalkulator')}>Hitung produk pertama</Button>} />
        </Card>
      </>
    )

  const profitData = s.sorted.map((x) => ({ name: x.p.name, profit: Math.round(x.r.profit), id: x.p.id }))
  const costData = s.sorted.map((x) => {
    const pr = x.p.price
    return {
      name: x.p.name.length > 16 ? x.p.name.slice(0, 15) + '…' : x.p.name,
      Modal: (x.p.cost / pr) * 100,
      Marketplace: (x.r.marketplaceTotal / pr) * 100,
      'Iklan & kemasan': ((x.p.ads + x.p.packaging) / pr) * 100,
      Diskon: (x.p.discount / pr) * 100,
      Untung: Math.max(0, x.r.margin),
    }
  })
  const COST_COLORS: Record<string, string> = { Modal: '#142B4D', Marketplace: '#2563EB', 'Iklan & kemasan': '#93B9FF', Diskon: '#FFB84D', Untung: '#16834A' }
  const byMargin = [...list].sort((a, b) => b.r.margin - a.r.margin)
  const maxAbsMargin = Math.max(...list.map((x) => Math.abs(x.r.margin)), LOW_MARGIN_THRESHOLD)

  return (
    <>
      <PageHeader title="Analisis keuntungan" sub={`Dari ${s.n} produk tersimpan · margin rata-rata ${percent(s.avgMargin)}`} />

      <Reveal>
        <Card className="mesh-card relative overflow-hidden p-5 text-ink sm:p-7">
          <p className="flex items-center gap-2 text-[15px] font-bold text-navy">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-navy text-white">
              <Lightbulb size={15} />
            </span>
            Insight dari datamu
          </p>
          <Stagger as="ul" amount={0.05} className="mt-4 grid gap-2.5 lg:grid-cols-2">
            {notes.map((n, i) => {
              const T = TONE[n.tone]
              return (
                <motion.li key={i} variants={staggerItem} className="flex gap-3 rounded-[20px] bg-white/95 p-3.5 text-[14px] font-medium text-ink shadow-card">
                  <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full', T.cls)}>
                    <T.icon size={16} />
                  </span>
                  <span className="pt-1">{n.text}</span>
                </motion.li>
              )
            })}
          </Stagger>
        </Card>
      </Reveal>

      <Stagger className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { l: 'Total untung / unit', v: <CountUp value={s.totalProfit} /> },
          { l: 'Margin rata-rata', v: <CountUp value={s.avgMargin} format="percent" /> },
          { l: 'Porsi biaya marketplace', v: <CountUp value={s.feeShare} format="percent" /> },
          { l: 'Produk rugi', v: <span className={s.loss.length ? 'text-bad' : ''}><CountUp value={s.loss.length} format="int" /></span> },
        ].map((m) => (
          <Card key={m.l} lift variants={staggerItem} className="p-4 sm:p-5">
            <p className="text-[12px] font-semibold text-muted">{m.l}</p>
            <p className="tabular mt-1.5 text-[22px] font-bold tracking-tight sm:text-[26px]">{m.v}</p>
          </Card>
        ))}
      </Stagger>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <CardHead title="Untung per produk" sub="Per unit terjual, setelah semua biaya" />
          <div className="mt-4" style={{ height: Math.max(220, profitData.length * 38) }}>
            <ResponsiveContainer>
              <BarChart data={profitData} layout="vertical" margin={{ left: 0, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="#E6ECF4" />
                <XAxis type="number" {...axisProps} tickFormatter={(v: number) => compactRupiah(v)} />
                <YAxis type="category" dataKey="name" width={128} {...axisProps} tickFormatter={(v: string) => (v.length > 18 ? v.slice(0, 17) + '…' : v)} />
                <ReferenceLine x={0} stroke="#8A97AB" />
                <Tooltip {...chartTooltip} formatter={(v) => [rupiah(Number(v), { sign: true }), 'Untung']} cursor={{ fill: '#F1F5FB' }} />
                <RBar dataKey="profit" radius={[6, 6, 6, 6]} barSize={18}>
                  {profitData.map((d) => (
                    <Cell key={d.id} fill={d.profit < 0 ? '#DC4545' : '#2563EB'} />
                  ))}
                </RBar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title="Perbandingan marketplace" sub="Margin rata-rata dan porsi biaya per platform" />
          <ul className="mt-5 flex flex-col gap-5">
            {plats.map((p) => (
              <li key={p.platform}>
                <div className="flex items-center gap-2 text-[14px]">
                  <PlatformDot platform={p.platform} className="h-2.5 w-2.5" />
                  <span className="flex-1 font-bold">{p.platform}</span>
                  <span className="text-[12px] text-muted">{p.count} produk</span>
                  <span className={cx('tabular w-16 text-right font-bold', p.margin < 0 ? 'text-bad' : p.margin < LOW_MARGIN_THRESHOLD ? 'text-warn' : 'text-good')}>{percent(p.margin)}</span>
                </div>
                <Bar value={Math.max(0, p.margin)} max={Math.max(...plats.map((x) => x.margin), 1)} color={PLATFORM_COLOR[p.platform]} className="mt-2" />
                <p className="mt-1.5 text-[12px] text-muted">
                  Biaya marketplace {percent(p.feeShare)} dari harga · total untung {rupiah(p.profit, { sign: true })}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title="Ke mana harga jualmu pergi" sub="Komposisi biaya, persen dari harga jual" />
          <div className="mt-4" style={{ height: Math.max(240, costData.length * 38) }}>
            <ResponsiveContainer>
              <BarChart data={costData} layout="vertical" stackOffset="none" margin={{ left: 0, right: 8 }}>
                <CartesianGrid horizontal={false} stroke="#E6ECF4" />
                <XAxis type="number" domain={[0, 100]} {...axisProps} tickFormatter={(v: number) => `${v}%`} />
                <YAxis type="category" dataKey="name" width={118} {...axisProps} />
                <Tooltip {...chartTooltip} formatter={(v, n) => [percent(Number(v)), String(n)]} cursor={{ fill: '#F1F5FB' }} />
                {Object.keys(COST_COLORS).map((k, i, arr) => (
                  <RBar key={k} dataKey={k} stackId="c" fill={COST_COLORS[k]} barSize={18} radius={i === arr.length - 1 ? [0, 6, 6, 0] : i === 0 ? [6, 0, 0, 6] : 0} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-muted">
            {Object.entries(COST_COLORS).map(([k, c]) => (
              <span key={k} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />
                {k}
              </span>
            ))}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title="Tren margin" sub="Rata-rata margin per bulan dari riwayat perhitungan" />
          <div className="mt-4 h-[260px]">
            <ResponsiveContainer>
              <LineChart data={trend} margin={{ left: -12, right: 12, top: 8 }}>
                <CartesianGrid vertical={false} stroke="#E6ECF4" />
                <XAxis dataKey="month" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={(v: number) => `${v}%`} domain={['auto', 'auto']} />
                <ReferenceLine y={LOW_MARGIN_THRESHOLD} stroke="#FFB84D" strokeDasharray="4 4" label={{ value: 'Ambang 10%', fill: '#a35f00', fontSize: 11, position: 'insideBottomRight' }} />
                <Tooltip {...chartTooltip} formatter={(v) => [v == null ? 'Belum ada data' : percent(Number(v)), 'Margin']} />
                <Line type="monotone" dataKey="margin" stroke="#2563EB" strokeWidth={3} dot={{ r: 4, fill: '#2563EB', strokeWidth: 0 }} activeDot={{ r: 6 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Card className="p-5 sm:p-6">
          <CardHead title="Analisis margin" sub={`Garis kuning = ambang margin sehat ${LOW_MARGIN_THRESHOLD}%`} />
          <ul className="mt-4 flex flex-col gap-3">
            {byMargin.map((x) => {
              const w = (Math.abs(x.r.margin) / maxAbsMargin) * 50
              return (
                <li key={x.p.id}>
                  <button type="button" onClick={() => nav(`/app/produk?id=${x.p.id}`)} className="group w-full text-left">
                    <span className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="truncate font-semibold group-hover:text-brand">{x.p.name}</span>
                      <span className={cx('tabular shrink-0 font-bold', x.r.status === 'loss' ? 'text-bad' : x.r.status === 'low' ? 'text-warn' : 'text-good')}>{percent(x.r.margin)}</span>
                    </span>
                    <span className="relative mt-1.5 block h-2.5 rounded-full bg-canvas">
                      <span className="absolute inset-y-[-3px] left-1/2 w-px bg-muted/50" />
                      <span className="absolute inset-y-[-3px] w-0.5 bg-gold" style={{ left: `${50 + (LOW_MARGIN_THRESHOLD / maxAbsMargin) * 50}%` }} />
                      <motion.span
                        style={{ width: `${w}%` }}
                        initial={{ scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.7, ease: EASE }}
                        className={cx('absolute inset-y-0 rounded-full', x.r.margin < 0 ? 'right-1/2 origin-right bg-bad' : 'left-1/2 origin-left', x.r.status === 'low' ? 'bg-gold' : x.r.status === 'profitable' && 'bg-good')}
                      />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title="Produk rugi" sub="Harga impas = harga jual minimum agar untung Rp0" />
          {s.loss.length === 0 ? (
            <p className="mt-6 flex items-center gap-2 rounded-[18px] bg-good-soft px-4 py-3 text-[14px] font-semibold text-good">
              <CircleCheck size={18} /> Tidak ada produk yang merugi.
            </p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5">
              {s.loss.map((x) => {
                const be = breakEven(x.p)
                return (
                  <li key={x.p.id} className="rounded-[20px] bg-bad-soft/60 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold">{x.p.name}</p>
                        <p className="text-[12px] text-muted">
                          {x.p.platform} · dijual {rupiah(x.p.price)}
                        </p>
                      </div>
                      <span className="tabular shrink-0 text-[14px] font-bold text-bad">{rupiah(x.r.profit, { sign: true })}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                      {be != null && <span className="rounded-full bg-white px-3 py-1.5 font-semibold">Impas {rupiah(be)}</span>}
                      {x.r.minPrice != null && <span className="rounded-full bg-white px-3 py-1.5 font-semibold">Harga min. target {rupiah(x.r.minPrice)}</span>}
                      <button type="button" onClick={() => nav(`/app/kalkulator?id=${x.p.id}`)} className="ml-auto rounded-full bg-ink px-3.5 py-1.5 font-semibold text-white hover:bg-navy">
                        Perbaiki harga
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  )
}
