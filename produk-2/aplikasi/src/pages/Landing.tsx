import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion'
import {
  ArrowRight, BarChart3, Bell, Calculator, Check, CheckCircle2, ChevronDown, Menu, Percent, ReceiptText, RefreshCcw, Tag, TrendingUp, TriangleAlert, X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ScrollTop } from '../components/ScrollTop'
import { smoothScrollTo } from '../lib/smoothScroll'
import { ScrollWords } from '../components/ScrollWords'
import { Button, CountUp, EASE, Logo, Reveal, Segmented, StatusPill, Stagger, StaggerItem, cx, spring } from '../components/ui'
import { calculate, parseNumber } from '../lib/calc'
import { percent, rupiah, toFieldString } from '../lib/format'
import { useApp } from '../state/app'

const scrollTo = (id: string) => {
  const el = document.getElementById(id)
  // Lenis sudah memperhitungkan scroll-margin (scroll-mt-6) tiap section.
  if (el) smoothScrollTo(el)
}

const DEMO_BARS = [46625, 38420, 28125, 8750, 5030, 4000, -750, -1910]

/** Garis progres baca di atas layar, mengikuti scroll (useScroll + useSpring). */
function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 })
  return <motion.div aria-hidden className="fixed inset-x-0 top-0 z-[70] h-1 origin-left bg-[linear-gradient(90deg,#2563EB,#60A5FA,#FFB84D)]" style={{ scaleX }} />
}

function Float({ children, delay = 0, className, amp = 10 }: { children: React.ReactNode; delay?: number; className?: string; amp?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      className={className}
      animate={reduce ? undefined : { y: [0, -amp, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut', delay }}
    >
      {children}
    </motion.div>
  )
}

function HeroMockup() {
  const max = Math.max(...DEMO_BARS.map(Math.abs))
  return (
    <div className="relative mx-auto w-full max-w-[640px] lg:mx-0">
      <Float amp={8}>
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 0.15 }}
          className="glass rounded-[32px] p-4 shadow-[0_40px_80px_-30px_rgb(20_43_77/0.35)] sm:p-5"
        >
          <div className="flex items-center justify-between px-1">
            <div>
              <p className="text-[15px] font-bold">Halo, Rina</p>
              <p className="text-[12px] text-muted">Ringkasan 8 produk · 4 marketplace</p>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-white shadow-card">
              <Bell size={16} />
            </span>
          </div>
          <div className="mesh-card mt-4 flex flex-col items-center rounded-[24px] px-4 py-5">
            <p className="text-[12px] font-medium text-navy/80">Total potensi untung per unit terjual</p>
            <p className="mt-1 text-[34px] font-bold tracking-[-0.04em] sm:text-[40px]">
              <CountUp value={128290} />
            </p>
            <span className="mt-1 rounded-full bg-gold px-3 py-1 text-[12px] font-semibold">Margin rata-rata 12,0%</span>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_190px]">
            <div className="rounded-[22px] bg-white p-4">
              <div className="flex justify-between text-[13px]">
                <span className="font-bold">Untung per produk</span>
                <span className="text-muted">per unit</span>
              </div>
              <div className="mt-3 flex h-36 items-end gap-1.5">
                {DEMO_BARS.map((v, i) => (
                  <motion.div
                    key={i}
                    className="flex-1 rounded-t-lg rounded-b-sm"
                    style={{ background: v < 0 ? '#F3B0B0' : i % 2 ? 'linear-gradient(#FFD58A,#FFE7B8)' : 'linear-gradient(#FFB84D,#FFE7B8)' }}
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(8, (Math.abs(v) / max) * 100)}%` }}
                    transition={{ ...spring, delay: 0.5 + i * 0.05 }}
                  />
                ))}
              </div>
            </div>
            <div className="hidden flex-col gap-3 rounded-[22px] bg-white p-4 sm:flex">
              <p className="text-[13px] font-bold">Status produk</p>
              {[
                ['Profitable', 5, '#16834A'],
                ['Low margin', 1, '#A35F00'],
                ['Loss', 2, '#DC4545'],
              ].map(([l, n, c]) => (
                <div key={l as string}>
                  <div className="flex justify-between text-[12px]">
                    <span className="text-muted">{l}</span>
                    <span className="font-bold" style={{ color: c as string }}>{n} produk</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-canvas">
                    <motion.div className="h-full rounded-full" style={{ background: c as string }} initial={{ width: 0 }} animate={{ width: `${((n as number) / 8) * 100}%` }} transition={{ duration: 0.8, delay: 0.7 }} />
                  </div>
                </div>
              ))}
              <div className="mt-auto rounded-xl bg-canvas p-3">
                <p className="text-[11px] text-muted">Potongan marketplace</p>
                <p className="text-[15px] font-bold">18,0% dari harga</p>
              </div>
            </div>
          </div>
        </motion.div>
      </Float>
      <Float delay={1.2} className="absolute -bottom-8 -left-2 w-[230px] sm:-left-8">
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8, ...spring }} className="glass rounded-[24px] p-4 shadow-[0_20px_40px_-12px_rgb(20_43_77/0.3)]">
          <p className="flex items-center gap-2 text-[13px] font-semibold">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-good-soft text-good">
              <TrendingUp size={15} />
            </span>
            Hoodie Fleece Navy
          </p>
          <p className="mt-1.5 text-[24px] font-bold tracking-tight text-good">+Rp46.625</p>
          <p className="text-[12px] text-muted">untung bersih per unit · 24,7%</p>
        </motion.div>
      </Float>
      <Float delay={2.4} amp={12} className="absolute -top-6 right-0 hidden w-[230px] sm:block">
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1, ...spring }} className="rounded-[22px] bg-navy p-4 text-white shadow-[0_20px_40px_-12px_rgb(20_43_77/0.5)]">
          <p className="flex items-center gap-2 text-[12px] font-semibold text-gold">
            <TriangleAlert size={14} /> Tarif Shopee naik
          </p>
          <p className="mt-1.5 text-[13px] leading-snug">Tote Bag kini rugi Rp1.910 per unit. Harga aman mulai Rp39.330.</p>
        </motion.div>
      </Float>
    </div>
  )
}

/** Kalkulator mini yang benar-benar menghitung (Shopee 12% + 6% + Rp1.250). */
function MiniCalculator() {
  const [price, setPrice] = useState('50.000')
  const [cost, setCost] = useState('28.000')
  const p = parseNumber(price)
  const c = parseNumber(cost)
  const valid = p != null && !Number.isNaN(p) && p > 0 && c != null && !Number.isNaN(c) && c >= 0
  const r = valid ? calculate({ price: p!, cost: c!, discount: 0, adminPct: 12, programPct: 6, fixedFee: 1250, packaging: 1000, ads: 2000, target: 0 }) : null
  const onChange = (set: (s: string) => void) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const n = parseNumber(e.target.value)
    set(n == null ? '' : Number.isNaN(n) ? e.target.value.replace(/[^\d.]/g, '') : toFieldString(n))
  }
  return (
    <div className="rounded-[24px] bg-white/90 p-5 shadow-[0_16px_40px_-16px_rgb(20_43_77/0.25)]">
      <div className="grid grid-cols-2 gap-3">
        {[
          ['Harga jual', price, setPrice, 'mini-price'],
          ['Modal', cost, setCost, 'mini-cost'],
        ].map(([l, v, set, id]) => (
          <label key={id as string} htmlFor={id as string} className="flex flex-col gap-1">
            <span className="text-[12px] font-medium text-muted">{l as string}</span>
            <span className="flex h-11 items-center gap-1.5 rounded-xl bg-canvas px-3 ring-1 ring-transparent focus-within:ring-brand">
              <span className="text-[13px] text-muted">Rp</span>
              <input id={id as string} inputMode="numeric" value={v as string} onChange={onChange(set as (s: string) => void)} className="tabular w-full min-w-0 bg-transparent text-[15px] font-semibold outline-none" />
            </span>
          </label>
        ))}
      </div>
      <div className="mt-4 space-y-2 text-[14px]">
        {r ? (
          <>
            <Line l="Potongan marketplace (12% + 6% + Rp1.250)" v={`−${rupiah(r.marketplaceTotal)}`} />
            <Line l="Dana diterima" v={rupiah(r.received)} />
            <Line l="Modal + kemasan Rp1.000 + iklan Rp2.000" v={`−${rupiah(r.operationalTotal)}`} />
            <div className="my-2 h-px bg-line" />
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold">Untung bersih per unit</span>
              <span className={cx('text-[22px] font-bold tracking-tight', r.status === 'loss' ? 'text-bad' : r.status === 'low' ? 'text-warn' : 'text-good')}>
                <CountUp value={r.profit} />
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-muted">Margin {percent(r.margin)}</span>
              <StatusPill status={r.status} />
            </div>
          </>
        ) : (
          <p className="rounded-xl bg-canvas p-3 text-[13px] text-muted">Isi harga jual dan modal untuk melihat hasil.</p>
        )}
      </div>
    </div>
  )
}

const Line = ({ l, v }: { l: string; v: string }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-muted">{l}</span>
    <span className="tabular shrink-0 font-semibold">{v}</span>
  </div>
)

function Eyebrow({ children, light }: { children: React.ReactNode; light?: boolean }) {
  return <p className={cx('text-[12px] font-bold uppercase tracking-[0.16em]', light ? 'text-gold' : 'text-brand')}>{children}</p>
}

const FAQ = [
  ['Apakah tarif marketplace diisi otomatis?', 'Tidak. Tarif berbeda per kategori dan program, jadi Anda mengisi persentase sesuai pusat penjual toko sendiri. Sisa Untung menyimpan tarif terakhir per platform dan memakainya untuk produk baru.'],
  ['Bagaimana harga jual minimum dihitung?', 'Harga minimum = diskon + (modal + kemasan + iklan + biaya tetap + target untung) ÷ (1 − % admin − % program). Potongan persen dihitung dari harga setelah diskon, sekali saja, tanpa dihitung dua kali.'],
  ['Bisa dipakai untuk TikTok Shop dan Lazada?', 'Bisa. Tersedia Shopee, Tokopedia, TikTok Shop, Lazada, dan "Lainnya" untuk marketplace dengan tarif manual.'],
]

const PREVIEW_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'produk', label: 'Daftar Produk' },
  { value: 'tarif', label: 'Tarif' },
] as const

function Preview() {
  const [tab, setTab] = useState<(typeof PREVIEW_TABS)[number]['value']>('overview')
  const products = useMemo(
    () => [
      ['Hoodie Fleece Navy', 'Tokopedia', 46625, 24.7, 'profitable'],
      ['Kemeja Linen', 'Lazada', 38420, 24.2, 'profitable'],
      ['Kaos Polos Hitam M', 'Shopee', 8750, 17.5, 'profitable'],
      ['Topi Baseball', 'TikTok Shop', 4000, 6.2, 'low'],
      ['Tote Bag Kanvas', 'Shopee', -1910, -5.2, 'loss'],
    ] as const,
    [],
  )
  return (
    <div className="flex flex-col items-center gap-8">
      <Segmented id="preview" value={tab} onChange={setTab} options={[...PREVIEW_TABS]} className="bg-white/10 [&_button]:text-[#C9D6EA] [&_button[aria-selected=true]]:text-ink" />
      <div className="mesh w-full max-w-[1100px] rounded-[32px] p-4 shadow-[0_40px_80px_-20px_rgb(0_0_0/0.45)] sm:p-6">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }}>
            {tab === 'overview' && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Total produk', '8'],
                  ['Potensi untung', 'Rp128.290'],
                  ['Margin rata-rata', '12,0%'],
                  ['Produk merugi', '2'],
                ].map(([l, v], i) => (
                  <div key={l} className="rounded-[22px] bg-white p-5">
                    <p className="text-[13px] text-muted">{l}</p>
                    <p className={cx('mt-2 text-[26px] font-bold tracking-tight', i === 3 && 'text-bad')}>{v}</p>
                  </div>
                ))}
                <div className="rounded-[22px] bg-white p-5 sm:col-span-2 lg:col-span-4">
                  <p className="text-[14px] font-bold">Untung bersih per unit</p>
                  <div className="mt-4 flex h-40 items-end gap-3">
                    {DEMO_BARS.map((v, i) => (
                      <motion.div key={i} className="flex-1 rounded-t-xl" style={{ background: v < 0 ? '#F3B0B0' : i < 3 ? 'linear-gradient(#2563EB,#9DBBF5)' : 'linear-gradient(#FFB84D,#FFE2A8)' }} initial={{ height: 0 }} animate={{ height: `${Math.max(6, (Math.abs(v) / 46625) * 100)}%` }} transition={{ ...spring, delay: i * 0.04 }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            {tab === 'produk' && (
              <div className="overflow-x-auto rounded-[22px] bg-white">
                <table className="w-full min-w-[560px] text-left text-[14px]">
                  <thead className="bg-[#F8FAFC] text-[12px] text-muted">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Produk</th>
                      <th className="px-5 py-3 font-semibold">Marketplace</th>
                      <th className="px-5 py-3 text-right font-semibold">Untung</th>
                      <th className="px-5 py-3 text-right font-semibold">Margin</th>
                      <th className="px-5 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map(([n, m, u, mg, s]) => (
                      <tr key={n} className="border-t border-line">
                        <td className="px-5 py-3 font-semibold">{n}</td>
                        <td className="px-5 py-3 text-muted">{m}</td>
                        <td className={cx('tabular px-5 py-3 text-right font-bold', u < 0 ? 'text-bad' : 'text-good')}>{rupiah(u)}</td>
                        <td className="tabular px-5 py-3 text-right">{percent(mg)}</td>
                        <td className="px-5 py-3"><StatusPill status={s} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {tab === 'tarif' && (
              <div className="grid gap-3 lg:grid-cols-[1fr_1.4fr]">
                <div className="flex items-center gap-3 rounded-[22px] bg-good-soft p-5 lg:col-span-2">
                  <CheckCircle2 className="text-good" />
                  <p className="text-[14px] font-bold text-good">Tarif berhasil diperbarui. Semua produk telah dihitung ulang.</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[['3', 'Diperbarui'], ['3', 'Untung turun'], ['1', 'Jadi rugi'], ['2', 'Masih untung']].map(([v, l]) => (
                    <div key={l} className="rounded-[22px] bg-white p-5">
                      <p className="text-[28px] font-bold">{v}</p>
                      <p className="text-[13px] text-muted">{l}</p>
                    </div>
                  ))}
                </div>
                <div className="rounded-[22px] bg-white p-5 text-[14px]">
                  {[['Kaos Polos Hitam M', 'Rp11.750', 'Rp8.750'], ['Kaus Kaki Ankle', 'Rp6.770', 'Rp5.030'], ['Tote Bag Kanvas', 'Rp310', '−Rp1.910']].map(([n, b, a]) => (
                    <div key={n} className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-0">
                      <span className="font-semibold">{n}</span>
                      <span className="tabular text-muted">
                        <s>{b}</s> → <b className={a.startsWith('−') ? 'text-bad' : 'text-good'}>{a}</b>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export default function Landing() {
  const { user, loginDemo } = useApp()
  const nav = useNavigate()
  const [menu, setMenu] = useState(false)
  const [open, setOpen] = useState(0)
  const start = () => nav(user ? '/app/kalkulator' : '/daftar')
  const demo = () => {
    loginDemo()
    nav('/app/overview')
  }
  const links: [string, string][] = [['top', 'Beranda'], ['fitur', 'Fitur'], ['cara-kerja', 'Cara Kerja'], ['harga', 'Harga']]

  // Parallax hero: teks naik & memudar, mockup turun & mengecil saat hero digulir keluar.
  const reduce = useReducedMotion()
  const heroRef = useRef<HTMLElement>(null)
  const { scrollYProgress: heroP } = useScroll({ target: heroRef, offset: ['start start', 'end start'] })
  const copyY = useTransform(heroP, [0, 1], [0, -70])
  const copyOpacity = useTransform(heroP, [0, 0.75], [1, 0.15])
  const mockY = useTransform(heroP, [0, 1], [0, 110])
  const mockScale = useTransform(heroP, [0, 1], [1, 0.93])

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} id="top">
      <ScrollProgress />
      {/* HERO */}
      <section ref={heroRef} className="mesh relative overflow-hidden px-4 pb-24 pt-4 sm:px-8 lg:min-h-[100dvh] lg:px-16">
        <header className="glass relative z-30 mx-auto flex max-w-[1312px] items-center justify-between gap-3 rounded-full py-2 pl-4 pr-2 sm:pl-5">
          <Logo className="min-w-0 shrink" />
          <nav className="hidden items-center gap-9 md:flex" aria-label="Navigasi landing">
            {links.map(([id, l]) => (
              <button key={id} type="button" onClick={() => scrollTo(id)} className="relative text-[14px] font-medium text-muted transition-colors hover:text-ink after:absolute after:-bottom-1 after:left-0 after:h-0.5 after:w-0 after:rounded-full after:bg-brand after:transition-all hover:after:w-full">
                {l}
              </button>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            {/* Di HP tombol-tombol ini pindah ke menu, supaya tidak menimpa logo. */}
            <div className="hidden items-center gap-2 sm:flex">
              {user ? (
                <Button size="sm" onClick={() => nav('/app/overview')} iconRight={<ArrowRight size={16} />}>
                  Buka Dashboard
                </Button>
              ) : (
                <>
                  <Button size="sm" variant="ghost" onClick={() => nav('/masuk')}>
                    Login
                  </Button>
                  <Button size="sm" onClick={() => nav('/daftar')}>
                    Mulai Gratis
                  </Button>
                </>
              )}
            </div>
            <button type="button" className="grid h-11 w-11 place-items-center rounded-full bg-white md:hidden" aria-label={menu ? 'Tutup menu' : 'Buka menu'} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
              {menu ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
          <AnimatePresence>
            {menu && (
              <motion.div initial={{ opacity: 0, y: -10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} className="absolute inset-x-0 top-[calc(100%+8px)] rounded-[28px] bg-white p-3 shadow-lift md:hidden">
                {links.map(([id, l]) => (
                  <button key={id} type="button" onClick={() => { setMenu(false); scrollTo(id) }} className="flex h-12 w-full items-center rounded-2xl px-4 text-[15px] font-semibold hover:bg-canvas">
                    {l}
                  </button>
                ))}
                {user ? (
                  <Button block className="mt-2" iconRight={<ArrowRight size={16} />} onClick={() => nav('/app/overview')}>
                    Buka Dashboard
                  </Button>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Button variant="secondary" onClick={() => nav('/masuk')}>Login</Button>
                    <Button onClick={() => nav('/daftar')}>Mulai Gratis</Button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        <div className="mx-auto mt-12 grid max-w-[1312px] items-center gap-16 lg:mt-20 lg:grid-cols-[1fr_1.05fr] lg:gap-10">
          <motion.div style={reduce ? undefined : { y: copyY, opacity: copyOpacity }}>
          <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }} className="max-w-[580px]">
            <span className="glass inline-flex items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-[13px] font-medium text-navy">
              <span className="rounded-full bg-gold px-2.5 py-0.5 text-[11px] font-bold text-ink">Baru</span>
              Hitung ulang otomatis saat tarif marketplace berubah
            </span>
            <ScrollWords as="h1" mode="load" className="mt-6 text-[38px] font-bold leading-[1.05] tracking-[-0.04em] text-ink sm:text-[52px] lg:text-[58px]" text="Jangan cuma ramai penjualan. Pastikan bisnismu benar-benar untung." />
            <p className="mt-6 max-w-[500px] text-[17px] leading-relaxed text-muted sm:text-[18px]">
              Hitung keuntungan bersih setiap produk, pantau biaya marketplace, dan temukan harga jual ideal dalam satu dashboard.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" onClick={start} iconRight={<ArrowRight size={18} />}>
                Mulai Hitung Gratis
              </Button>
              <Button size="lg" variant="secondary" onClick={() => scrollTo('fitur')}>
                Pelajari Fitur
              </Button>
            </div>
            <button type="button" onClick={demo} className="mt-4 text-[14px] font-semibold text-brand underline-offset-4 hover:underline">
              atau coba akun demo dengan 8 produk contoh →
            </button>
          </motion.div>
          </motion.div>
          <motion.div style={reduce ? undefined : { y: mockY, scale: mockScale }}>
            <HeroMockup />
          </motion.div>
        </div>
      </section>

      {/* MASALAH */}
      <section className="px-4 py-24 sm:px-8 lg:px-16 lg:py-32">
        <div className="mx-auto max-w-[1312px]">
          <Reveal className="grid items-end gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
            <div>
              <Eyebrow>Masalah seller</Eyebrow>
              <ScrollWords className="mt-3 text-[32px] font-bold leading-[1.12] tracking-[-0.03em] sm:text-[40px]" text="Omzet naik, tapi saldo kok segitu-segitu saja?" />
              <p className="mt-4 text-[17px] leading-relaxed text-muted">
                Potongan admin, program gratis ongkir, voucher, kemasan, dan iklan memakan untung sedikit demi sedikit. Tanpa dihitung per produk, kerugian baru terasa di akhir bulan.
              </p>
            </div>
            <div className="rounded-[28px] bg-navy p-7 text-white">
              <p className="text-[14px] text-[#C9D6EA]">Dari harga Rp50.000, yang benar-benar tersisa</p>
              <p className="mt-1 text-[52px] font-bold tracking-[-0.04em]">
                <CountUp value={8750} />
              </p>
              <motion.div className="mt-3 flex h-3.5 origin-left gap-0.5 overflow-hidden rounded-full" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, ease: EASE }}>
                {[
                  [56, '#3B6FD8'],
                  [6, '#7FA4EE'],
                  [20.5, '#FFB84D'],
                  [17.5, '#4ADE80'],
                ].map(([w, c], i) => (
                  <div key={i} style={{ background: c as string, width: `${w}%` }} />
                ))}
              </motion.div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-[#C9D6EA]">
                {[['#3B6FD8', 'Modal 56%'], ['#7FA4EE', 'Kemasan & iklan 6%'], ['#FFB84D', 'Marketplace 20,5%'], ['#4ADE80', 'Untung 17,5%']].map(([c, l]) => (
                  <span key={l} className="flex items-center gap-1.5">
                    <i className="h-2 w-2 rounded-full" style={{ background: c }} /> {l}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>
          <Stagger className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              [ReceiptText, 'Potongan tersembunyi', 'Admin, program, dan biaya per pesanan dihitung dari harga setelah diskon, bukan harga coret.'],
              [Tag, 'Harga asal ikut kompetitor', 'Banting harga tanpa tahu batas bawah membuat produk laris tapi rugi.'],
              [RefreshCcw, 'Tarif berubah diam-diam', 'Saat marketplace menaikkan tarif, semua produk perlu dihitung ulang satu per satu.'],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Tag
              return (
                <StaggerItem key={t as string}>
                  <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 400, damping: 26 }} className="lift h-full rounded-[28px] bg-white p-7 shadow-card">
                    <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-bad-soft text-bad">
                      <I size={20} />
                    </span>
                    <h3 className="mt-5 text-[19px] font-bold tracking-tight">{t as string}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-muted">{d as string}</p>
                  </motion.div>
                </StaggerItem>
              )
            })}
          </Stagger>
        </div>
      </section>

      {/* SOLUSI & FITUR */}
      <section id="fitur" className="scroll-mt-6 bg-white px-4 py-24 sm:px-8 lg:px-16 lg:py-32">
        <div className="mx-auto max-w-[1312px]">
          <Reveal className="mx-auto max-w-[720px] text-center">
            <Eyebrow>Solusi Sisa Untung</Eyebrow>
            <ScrollWords className="mt-3 text-[32px] font-bold leading-[1.12] tracking-[-0.03em] sm:text-[40px]" text="Satu tempat untuk tahu sisa untung yang sebenarnya" />
            <p className="mt-4 text-[17px] text-muted">Masukkan harga dan biaya sekali. Tujuh angka penting dihitung real-time dan disimpan per produk. Coba langsung di bawah.</p>
          </Reveal>
          <div className="mt-14 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
            <Reveal className="mesh-card flex flex-col gap-6 rounded-[32px] p-6 sm:p-9 lg:flex-row lg:items-end">
              <div className="lg:w-[46%]">
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-white text-brand">
                  <Calculator size={20} />
                </span>
                <h3 className="mt-5 text-[24px] font-bold tracking-tight">Kalkulator keuntungan</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">Harga setelah diskon, potongan marketplace, dana diterima, untung bersih, margin, dan harga jual minimum — langsung saat Anda mengetik.</p>
              </div>
              <div className="lg:flex-1">
                <MiniCalculator />
              </div>
            </Reveal>
            <Stagger className="grid gap-5">
              <StaggerItem className="rounded-[32px] bg-navy p-7 text-white">
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-white/10 text-gold">
                  <Percent size={20} />
                </span>
                <h3 className="mt-8 text-[22px] font-bold tracking-tight">Tarif marketplace</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-[#C9D6EA]">Ubah tarif satu platform, semua produknya dihitung ulang. Platform lain tidak tersentuh.</p>
              </StaggerItem>
              <StaggerItem className="rounded-[32px] bg-white p-7 ring-1 ring-line">
                <span className="grid h-11 w-11 place-items-center rounded-[14px] bg-ice text-brand">
                  <BarChart3 size={20} />
                </span>
                <h3 className="mt-8 text-[22px] font-bold tracking-tight">Analisis & insight</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">Kalimat insight disusun dari data Anda: produk merugi, margin terendah, porsi biaya marketplace.</p>
              </StaggerItem>
            </Stagger>
          </div>
        </div>
      </section>

      {/* PREVIEW */}
      <section className="overflow-hidden bg-navy px-4 py-24 sm:px-8 lg:px-16 lg:py-32">
        <Reveal className="mx-auto mb-10 max-w-[720px] text-center">
          <Eyebrow light>Preview dashboard</Eyebrow>
          <ScrollWords className="mt-3 text-[32px] font-bold leading-[1.12] tracking-[-0.03em] text-white sm:text-[40px]" text="Semua produk, satu layar yang tenang" />
        </Reveal>
        <Preview />
      </section>

      {/* CARA KERJA */}
      <section id="cara-kerja" className="scroll-mt-6 px-4 py-24 sm:px-8 lg:px-16 lg:py-32">
        <div className="mx-auto max-w-[1312px]">
          <Reveal className="text-center">
            <Eyebrow>Cara kerja</Eyebrow>
            <ScrollWords className="mt-3 text-[32px] font-bold tracking-[-0.03em] sm:text-[40px]" text="Tiga langkah, dua menit per produk" />
          </Reveal>
          <Stagger className="mt-14 grid gap-5 md:grid-cols-3">
            {[
              ['01', 'Isi harga & biaya', 'Harga jual, modal, voucher, kemasan, iklan. Persentase marketplace bisa diedit manual.'],
              ['02', 'Lihat sisa untungnya', 'Tujuh angka muncul real-time dengan warna hijau, kuning, atau merah.'],
              ['03', 'Simpan & pantau', 'Produk tersimpan di akun Anda. Saat tarif berubah, hitung ulang sekali klik.'],
            ].map(([n, t, d], i) => (
              <StaggerItem key={n}>
                <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 400, damping: 26 }} className={cx('lift h-full rounded-[28px] p-8 shadow-card', i === 1 ? 'bg-navy text-white' : 'bg-white')}>
                  <p className={cx('text-[44px] font-bold tracking-[-0.04em]', i === 1 ? 'text-gold' : 'text-brand')}>{n}</p>
                  <h3 className="mt-4 text-[21px] font-bold tracking-tight">{t}</h3>
                  <p className={cx('mt-2 text-[15px] leading-relaxed', i === 1 ? 'text-[#C9D6EA]' : 'text-muted')}>{d}</p>
                </motion.div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* HARGA */}
      <section id="harga" className="scroll-mt-6 bg-white px-4 py-24 sm:px-8 lg:px-16 lg:py-32">
        <div className="mx-auto max-w-[1312px]">
          <Reveal className="text-center">
            <Eyebrow>Harga</Eyebrow>
            <ScrollWords className="mt-3 text-[32px] font-bold tracking-[-0.03em] sm:text-[40px]" text="Mulai gratis, semua fitur terbuka" />
          </Reveal>
          <Stagger className="mx-auto mt-14 grid max-w-[880px] gap-5 md:grid-cols-2">
            {[
              { name: 'Gratis', price: 'Rp0', per: 'selamanya', items: ['Produk tanpa batas', 'Kalkulator & harga minimum', 'Hitung ulang per platform', 'Laporan Excel bergrafik'], hi: false, cta: 'Daftar Gratis' },
              { name: 'Pro', price: 'Rp39.000', per: 'per bulan, segera', items: ['Semua fitur Gratis', 'Sinkron antar perangkat', 'Akses tim toko', 'Pengingat perubahan tarif'], hi: true, cta: 'Mulai dari Gratis' },
            ].map((p) => (
              <StaggerItem key={p.name}>
                <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 400, damping: 26 }} className={cx('flex h-full flex-col gap-5 rounded-[32px] p-8', p.hi ? 'mesh-card' : 'bg-canvas')}>
                  <div className="flex items-center justify-between">
                    <h3 className="text-[18px] font-bold">{p.name}</h3>
                    {p.hi && <span className="rounded-full bg-navy px-3 py-1 text-[11px] font-bold text-white">Segera hadir</span>}
                  </div>
                  <p className="flex items-end gap-2">
                    <span className="text-[44px] font-bold leading-none tracking-[-0.04em]">{p.price}</span>
                    <span className="pb-1 text-[14px] text-muted">{p.per}</span>
                  </p>
                  <ul className="space-y-3">
                    {p.items.map((it) => (
                      <li key={it} className="flex items-center gap-2.5 text-[15px]">
                        <Check size={18} className={p.hi ? 'text-brand' : 'text-good'} /> {it}
                      </li>
                    ))}
                  </ul>
                  <div className="flex-1" />
                  <Button block variant={p.hi ? 'primary' : 'secondary'} onClick={start}>
                    {user ? 'Buka Kalkulator' : p.cta}
                  </Button>
                </motion.div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </section>

      {/* FAQ */}
      <section className="px-4 py-24 sm:px-8 lg:px-16 lg:py-32">
        <div className="mx-auto grid max-w-[1312px] gap-10 lg:grid-cols-[420px_1fr] lg:gap-16">
          <Reveal>
            <Eyebrow>FAQ</Eyebrow>
            <ScrollWords className="mt-3 text-[32px] font-bold leading-[1.12] tracking-[-0.03em] sm:text-[40px]" text="Pertanyaan yang sering muncul" />
          </Reveal>
          <div className="flex flex-col gap-3">
            {FAQ.map(([q, a], i) => {
              const isOpen = open === i
              return (
                <div key={q} className={cx('rounded-[22px] bg-white ring-1 transition-shadow', isOpen ? 'ring-ice shadow-card' : 'ring-transparent')}>
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)} className="flex w-full items-center gap-4 px-6 py-5 text-left">
                    <span className="flex-1 text-[16px] font-semibold sm:text-[17px]">{q}</span>
                    <motion.span animate={{ rotate: isOpen ? 180 : 0 }} className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full', isOpen ? 'bg-navy text-white' : 'bg-canvas')}>
                      <ChevronDown size={16} />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28 }} className="overflow-hidden">
                        <p className="px-6 pb-6 text-[15px] leading-relaxed text-muted">{a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-24 sm:px-8 lg:px-16">
        <Reveal className="mx-auto flex max-w-[1312px] flex-col items-center gap-6 overflow-hidden rounded-[40px] bg-[radial-gradient(60%_80%_at_100%_100%,#FFB84D_0%,transparent_60%),linear-gradient(135deg,#2563EB,#142B4D)] px-6 py-20 text-center text-white sm:px-16">
          <ScrollWords className="max-w-[760px] text-[34px] font-bold leading-[1.08] tracking-[-0.035em] sm:text-[48px]" text="Tahu untungnya, kendalikan bisnismu." />
          <p className="text-[17px] text-ice">Hitung produk pertama Anda sekarang. Tanpa kartu kredit.</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button size="lg" variant="light" onClick={start} iconRight={<ArrowRight size={18} />}>
              {user ? 'Buka Kalkulator' : 'Buat Akun Gratis'}
            </Button>
            {!user && (
              <Button size="lg" variant="ghost" className="text-white hover:bg-white/10" onClick={demo}>
                Coba Akun Demo
              </Button>
            )}
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line px-4 py-8 sm:px-8 lg:px-16">
        <div className="mx-auto flex max-w-[1312px] flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-2">
            <Logo />
            <p className="text-[13px] text-muted">© 2026 Sisa Untung</p>
          </div>
          <div className="flex gap-6 text-[13px] text-muted">
            <button type="button" onClick={() => scrollTo('fitur')} className="hover:text-ink">Fitur</button>
            <button type="button" onClick={() => scrollTo('harga')} className="hover:text-ink">Harga</button>
            <Link to={user ? '/app/overview' : '/masuk'} className="hover:text-ink">{user ? 'Dashboard' : 'Login'}</Link>
          </div>
        </div>
      </footer>
      <ScrollTop className="fixed bottom-[max(20px,env(safe-area-inset-bottom))] right-5 sm:bottom-6 sm:right-6" />
    </motion.div>
  )
}
