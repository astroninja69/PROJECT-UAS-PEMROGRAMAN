import { AnimatePresence, motion } from 'framer-motion'
import { BookmarkPlus, Check, CopyPlus, Info, RotateCcw } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../components/app'
import { useToast } from '../../components/toast'
import { Button, Card, CountUp, Field, StatusPill, cx, toneText } from '../../components/ui'
import { calculate, parseNumber, PLATFORMS, validate, type CalcInput, type Platform } from '../../lib/calc'
import { percent, rupiah, toFieldString } from '../../lib/format'
import type { Product } from '../../lib/types'
import { useKeyboardOpen } from '../../lib/useKeyboardOpen'
import { useApp } from '../../state/app'

type NumKey = keyof CalcInput
type Form = Record<NumKey, string> & { name: string; platform: Platform }

const PCT: NumKey[] = ['adminPct', 'programPct']

const EMPTY: Form = { name: '', platform: 'Shopee', price: '', discount: '', cost: '', adminPct: '', programPct: '', fixedFee: '', packaging: '', ads: '', target: '' }

function fromProduct(p: Product): Form {
  const f = { ...EMPTY, name: p.name, platform: p.platform }
  for (const k of Object.keys(EMPTY) as (keyof Form)[]) {
    if (k === 'name' || k === 'platform') continue
    f[k] = toFieldString(p[k], PCT.includes(k))
  }
  return f
}

export default function Calculator() {
  const { data, saveProduct } = useApp()
  const [params, setParams] = useSearchParams()
  const nav = useNavigate()
  const toast = useToast()
  const kbd = useKeyboardOpen()
  const editId = params.get('id')
  const editing = editId ? data.products.find((p) => p.id === editId) : undefined
  const [form, setForm] = useState<Form>(() => (editing ? fromProduct(editing) : withFees(EMPTY, 'Shopee')))
  const [touched, setTouched] = useState<Partial<Record<keyof Form, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  function withFees(f: Form, platform: Platform): Form {
    const fee = data.fees[platform]
    if (!fee) return { ...f, platform }
    return { ...f, platform, adminPct: toFieldString(fee.adminPct, true), programPct: toFieldString(fee.programPct, true), fixedFee: toFieldString(fee.fixedFee) }
  }

  // Saat berpindah produk yang diedit (mis. dari daftar produk).
  useEffect(() => {
    if (editing) setForm(fromProduct(editing))
    setTouched({})
    setSubmitted(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId])

  const parsed = useMemo(() => {
    const out = {} as Record<NumKey, number | null>
    for (const k of Object.keys(EMPTY) as (keyof Form)[]) {
      if (k === 'name' || k === 'platform') continue
      out[k] = parseNumber(form[k])
    }
    return out
  }, [form])

  const errors = useMemo(() => {
    const e: Partial<Record<keyof Form, string>> = validate(parsed)
    for (const [k, v] of Object.entries(parsed)) if (v != null && Number.isNaN(v)) e[k as NumKey] = 'Masukkan angka yang valid.'
    if (!form.name.trim()) e.name = 'Nama produk wajib diisi untuk menyimpan.'
    return e
  }, [parsed, form.name])

  const calcErrors = Object.keys(errors).filter((k) => k !== 'name')
  const input: CalcInput | null = calcErrors.length
    ? null
    : (Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, v ?? 0])) as unknown as CalcInput)
  const result = input ? calculate(input) : null

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    let v = e.target.value
    if (k !== 'name') {
      if (PCT.includes(k as NumKey)) v = v.replace(/[^\d,]/g, '').replace(/(,.*),/g, '$1')
      else {
        const digits = v.replace(/\D/g, '')
        v = digits ? toFieldString(Number(digits)) : ''
      }
    }
    setForm((f) => ({ ...f, [k]: v }))
    setSavedAt(null)
  }
  const blur = (k: keyof Form) => () => setTouched((t) => ({ ...t, [k]: true }))
  const err = (k: keyof Form) => (touched[k] || submitted ? errors[k] : undefined)

  const save = (asNew = false) => {
    setSubmitted(true)
    if (Object.keys(errors).length || !input) {
      toast({ tone: 'error', title: 'Belum bisa disimpan', text: 'Periksa kolom yang ditandai merah.' })
      return
    }
    const p = saveProduct({ ...input, name: form.name.trim(), platform: form.platform }, asNew ? undefined : editing?.id)
    setSavedAt(Date.now())
    toast({ tone: 'success', title: editing && !asNew ? 'Perubahan disimpan' : 'Produk disimpan', text: `${p.name} · untung ${rupiah(calculate(p).profit)} per unit` })
    if (!editing || asNew) setParams({ id: p.id }, { replace: true })
  }
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    save()
  }
  const reset = () => {
    setForm(withFees(EMPTY, form.platform))
    setTouched({})
    setSubmitted(false)
    setSavedAt(null)
    if (editId) setParams({}, { replace: true })
  }

  const money = (k: NumKey, label: string, extra: Partial<React.ComponentProps<typeof Field>> = {}) => (
    <Field label={label} prefix="Rp" inputMode="numeric" placeholder="0" value={form[k]} onChange={set(k)} onBlur={blur(k)} error={err(k)} {...extra} />
  )
  const pct = (k: NumKey, label: string) => <Field label={label} suffix="%" inputMode="decimal" placeholder="0" value={form[k]} onChange={set(k)} onBlur={blur(k)} error={err(k)} />

  const marginPos = result ? Math.max(0, Math.min(100, ((result.margin + 10) / 40) * 100)) : 0

  return (
    <form onSubmit={onSubmit} noValidate>
      <PageHeader
        title={editing ? `Edit: ${editing.name}` : 'Kalkulator keuntungan'}
        sub="Hasil dihitung ulang setiap kali Anda mengetik."
      />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start">
        <Card className="flex flex-col gap-7 p-5 sm:p-7">
          <Group n={1} title="Informasi produk">
            <Field label="Nama produk" placeholder="mis. Kaos polos hitam M" value={form.name} onChange={set('name')} onBlur={blur('name')} error={err('name')} />
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-muted" id="platform-label">
                Platform marketplace
              </span>
              <div role="radiogroup" aria-labelledby="platform-label" className="flex flex-wrap gap-2">
                {PLATFORMS.map((p) => {
                  const on = form.platform === p
                  return (
                    <motion.button
                      key={p}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => setForm((f) => withFees(f, p))}
                      className={cx('inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors', on ? 'bg-navy text-white' : 'bg-canvas text-ink hover:bg-[#e9eef5]')}
                    >
                      {on && <Check size={14} />}
                      {p}
                    </motion.button>
                  )
                })}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {money('price', 'Harga jual')}
              {money('discount', 'Diskon atau voucher toko per unit')}
            </div>
          </Group>
          <Group n={2} title="Biaya marketplace">
            <div className="grid gap-4 sm:grid-cols-2">
              {pct('adminPct', 'Biaya admin (% dari harga setelah diskon)')}
              {pct('programPct', 'Biaya program, mis. gratis ongkir (%)')}
            </div>
            {money('fixedFee', 'Biaya tetap per pesanan')}
            <p className="flex gap-2 rounded-2xl bg-canvas px-4 py-3 text-[12px] leading-relaxed text-muted">
              <Info size={15} className="mt-0.5 shrink-0 text-brand" />
              {data.fees[form.platform]
                ? `Diisi dari tarif ${form.platform} yang terakhir Anda simpan. Tetap bisa diubah untuk produk ini.`
                : 'Isi persentase sesuai pusat penjual toko Anda. Besarnya berbeda per kategori dan program, jadi tidak diisi otomatis.'}
            </p>
          </Group>
          <Group n={3} title="Biaya operasional & target">
            <div className="grid gap-4 sm:grid-cols-2">
              {money('cost', 'Modal per unit')}
              {money('packaging', 'Kemasan per unit')}
              {money('ads', 'Iklan per unit terjual')}
              {money('target', 'Target untung per unit')}
            </div>
          </Group>
        </Card>

        <div className="flex flex-col gap-4 lg:sticky lg:top-6">
          <Card className={cx('p-6', result?.status === 'loss' ? 'mesh-loss' : 'mesh-card')}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] font-semibold text-navy">Untung bersih per unit</p>
              {result && <StatusPill status={result.status} />}
            </div>
            <AnimatePresence mode="wait">
              {result ? (
                <motion.div key="r" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <p className={cx('mt-2 text-[46px] font-bold leading-none tracking-[-0.045em]', toneText(result.status))}>
                    <CountUp value={result.profit} />
                  </p>
                  <div className="mt-5">
                    <div className="flex justify-between text-[13px]">
                      <span className="font-medium text-navy">Profit margin</span>
                      <b className={toneText(result.status)}>{percent(result.margin)}</b>
                    </div>
                    <div className="relative mt-2 h-2.5 rounded-full bg-[linear-gradient(90deg,#F3B0B0_0%,#F3B0B0_25%,#FFE2A8_25%,#FFE2A8_50%,#A7E3BE_50%,#A7E3BE_100%)]">
                      <motion.span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-navy shadow" animate={{ left: `${marginPos}%` }} transition={{ type: 'spring', stiffness: 200, damping: 22 }} />
                    </div>
                    <div className="mt-2 flex justify-between text-[11px] text-muted">
                      <span>Rugi &lt; 0%</span>
                      <span>Tipis 0–10%</span>
                      <span>Sehat ≥ 10%</span>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <motion.p key="e" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3 rounded-2xl bg-white/70 p-4 text-[14px] text-muted">
                  {calcErrors.length && (parsed.price != null || parsed.cost != null) ? 'Periksa kolom yang ditandai merah.' : 'Isi harga jual dan modal per unit untuk melihat hasil.'}
                </motion.p>
              )}
            </AnimatePresence>
          </Card>

          <Card className="p-6">
            <div className="space-y-3 text-[14px]">
              <Line n={1} l="Harga setelah diskon" v={result && rupiah(result.priceAfterDiscount)} />
              <Line sub l={`Biaya admin ${form.adminPct || 0}%`} v={result && `−${rupiah(result.adminFee)}`} />
              <Line sub l={`Biaya program ${form.programPct || 0}%`} v={result && `−${rupiah(result.programFee)}`} />
              <Line sub l="Biaya tetap per pesanan" v={result && `−${rupiah(parsed.fixedFee ?? 0)}`} />
              <Line n={2} l="Total potongan marketplace" v={result && `−${rupiah(result.marketplaceTotal)}`} tone="bad" />
              <Line n={3} l="Dana diterima" v={result && rupiah(result.received)} />
              <Line n={4} l="Total modal dan biaya operasional" v={result && `−${rupiah(result.operationalTotal)}`} tone="bad" />
              <div className="h-px bg-line" />
              <Line n={5} l="Untung bersih per unit" v={result && rupiah(result.profit)} tone={result ? (result.status === 'loss' ? 'bad' : result.status === 'low' ? 'warn' : 'good') : undefined} big />
              <Line n={6} l="Profit margin" v={result && percent(result.margin)} />
            </div>
            <div className="mt-5 rounded-[18px] bg-canvas p-4">
              <p className="text-[12px] text-muted">7 · Harga jual minimum untuk target {rupiah(parsed.target ?? 0)}</p>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                <p className="tabular text-[22px] font-bold tracking-tight">{result ? (result.minPrice != null ? rupiah(result.minPrice) : 'Tidak terhitung') : '—'}</p>
                {result?.minPrice != null && input && (
                  <span className={cx('rounded-full px-2.5 py-1 text-[11px] font-bold', result.minPrice > input.price ? 'bg-warn-soft text-warn' : 'bg-good-soft text-good')}>
                    {result.minPrice > input.price ? `+${rupiah(result.minPrice - input.price)} dari harga kini` : 'Target tercapai'}
                  </span>
                )}
              </div>
            </div>
          </Card>

          <div className="hidden gap-2 lg:flex">
            <Button type="submit" block icon={savedAt ? <Check size={16} /> : <BookmarkPlus size={16} />}>
              {savedAt ? 'Tersimpan' : editing ? 'Simpan Perubahan' : 'Simpan Produk'}
            </Button>
            {editing && (
              <Button variant="secondary" onClick={() => save(true)} icon={<CopyPlus size={16} />} title="Simpan sebagai produk baru">
                Baru
              </Button>
            )}
            <Button variant="secondary" onClick={reset} icon={<RotateCcw size={16} />}>
              Reset
            </Button>
          </div>
          {editing && (
            <button type="button" onClick={() => nav('/app/produk')} className="hidden text-[13px] font-semibold text-brand hover:underline lg:block">
              ← Kembali ke daftar produk
            </button>
          )}
        </div>
      </div>

      {/* Bar aksi mobile: sticky di dalam area scroll (bukan position: fixed), jadi stabil di iOS Safari */}
      <div aria-hidden={kbd || undefined} className={cx('sticky bottom-0 z-30 -mx-1 mt-4 pb-1 lg:hidden', kbd && 'hidden')}>
        <div className="mx-auto flex max-w-[440px] items-center gap-3 rounded-[24px] border border-white bg-white/95 p-2 pl-4 shadow-[0_10px_28px_-8px_rgb(20_43_77/0.3)]">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] text-muted">Untung / unit</p>
            <p className={cx('tabular truncate text-[17px] font-bold', result ? toneText(result.status) : 'text-muted')}>{result ? rupiah(result.profit) : '—'}</p>
          </div>
          <button type="button" onClick={reset} aria-label="Reset formulir" className="grid h-11 w-11 place-items-center rounded-full bg-white text-muted">
            <RotateCcw size={17} />
          </button>
          <Button type="submit" icon={savedAt ? <Check size={16} /> : <BookmarkPlus size={16} />}>
            {savedAt ? 'Tersimpan' : 'Simpan'}
          </Button>
        </div>
      </div>
    </form>
  )
}

function Group({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-4 flex items-center gap-2.5">
        <span className="grid h-6 w-6 place-items-center rounded-full bg-ice text-[12px] font-bold text-brand">{n}</span>
        <span className="text-[15px] font-bold">{title}</span>
      </legend>
      {children}
    </fieldset>
  )
}

function Line({ l, v, n, sub, tone, big }: { l: string; v: string | null | false; n?: number; sub?: boolean; tone?: 'bad' | 'good' | 'warn'; big?: boolean }) {
  const c = tone === 'bad' ? 'text-bad' : tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : 'text-ink'
  return (
    <div className={cx('flex items-center justify-between gap-3', sub && 'pl-7 text-[13px]')}>
      <span className={cx('flex items-center gap-2', sub ? 'text-muted' : 'font-semibold', big && 'text-[16px]')}>
        {n && <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-canvas text-[10px] font-bold text-muted">{n}</span>}
        {l}
      </span>
      <span className={cx('tabular shrink-0 font-bold', sub ? 'font-medium text-muted' : c, big && 'text-[20px]')}>{v || '—'}</span>
    </div>
  )
}
