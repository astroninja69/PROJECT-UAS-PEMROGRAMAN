import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, CheckCircle2, RefreshCw, Save, TrendingDown, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { PageHeader, PlatformDot } from '../../components/app'
import { useToast } from '../../components/toast'
import { Button, Card, CardHead, CountUp, Field, Modal, cx } from '../../components/ui'
import { PLATFORMS, parseNumber, type Platform } from '../../lib/calc'
import { number, percent, rupiah, toFieldString } from '../../lib/format'
import type { FeeChangeSummary, FeeSetting } from '../../lib/types'
import { useApp } from '../../state/app'

interface Form {
  adminPct: string
  programPct: string
  fixedFee: string
}

const fromFee = (f?: FeeSetting): Form => ({
  adminPct: f ? toFieldString(f.adminPct, true) : '',
  programPct: f ? toFieldString(f.programPct, true) : '',
  fixedFee: f ? number(f.fixedFee) : '',
})

const digitsOnly = (v: string) => {
  const d = v.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  return d ? number(Number(d)) : ''
}
const pctOnly = (v: string) => v.replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '')

export default function Fees() {
  const { data, previewFees, applyFees, saveFeeOnly } = useApp()
  const toast = useToast()
  const firstWithProducts = PLATFORMS.find((p) => data.products.some((x) => x.platform === p)) ?? 'Shopee'
  const [platform, setPlatform] = useState<Platform>(firstWithProducts)
  const [form, setForm] = useState<Form>(() => fromFee(data.fees[firstWithProducts]))
  const [touched, setTouched] = useState(false)
  const [preview, setPreview] = useState<FeeChangeSummary | null>(null)
  const [result, setResult] = useState<FeeChangeSummary | null>(null)

  useEffect(() => {
    setForm(fromFee(data.fees[platform]))
    setTouched(false)
    // hanya saat platform berganti
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform])

  const count = (p: Platform) => data.products.filter((x) => x.platform === p).length
  const saved = data.fees[platform]

  const parsed = useMemo(() => {
    const a = parseNumber(form.adminPct)
    const pr = parseNumber(form.programPct)
    const f = parseNumber(form.fixedFee)
    const errors: Partial<Record<keyof Form, string>> = {}
    if (a == null) errors.adminPct = 'Wajib diisi'
    else if (Number.isNaN(a) || a < 0 || a > 100) errors.adminPct = 'Isi 0–100'
    if (pr == null) errors.programPct = 'Wajib diisi (isi 0 bila tidak ikut)'
    else if (Number.isNaN(pr) || pr < 0 || pr > 100) errors.programPct = 'Isi 0–100'
    if (f == null) errors.fixedFee = 'Wajib diisi (isi 0 bila tidak ada)'
    else if (Number.isNaN(f) || f < 0) errors.fixedFee = 'Tidak boleh negatif'
    if (!errors.adminPct && !errors.programPct && (a as number) + (pr as number) >= 100) errors.programPct = 'Total potongan persen harus di bawah 100%'
    const fee: FeeSetting | null = Object.keys(errors).length ? null : { adminPct: a as number, programPct: pr as number, fixedFee: f as number }
    return { errors, fee }
  }, [form])

  const unchanged = !!saved && !!parsed.fee && saved.adminPct === parsed.fee.adminPct && saved.programPct === parsed.fee.programPct && saved.fixedFee === parsed.fee.fixedFee
  const err = (k: keyof Form) => (touched ? parsed.errors[k] : undefined)

  const askApply = () => {
    setTouched(true)
    if (!parsed.fee) return
    setPreview(previewFees(platform, parsed.fee))
  }
  const confirmApply = () => {
    if (!parsed.fee) return
    const s = applyFees(platform, parsed.fee)
    setPreview(null)
    setResult(s)
    setTimeout(() => document.getElementById('fee-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250)
    toast({ tone: 'success', title: 'Tarif berhasil diperbarui.', text: 'Semua produk telah dihitung ulang.' })
  }
  const saveOnly = () => {
    setTouched(true)
    if (!parsed.fee) return
    saveFeeOnly(platform, parsed.fee)
    toast({ tone: 'success', title: `Tarif ${platform} disimpan`, text: 'Dipakai sebagai isian awal untuk produk baru. Produk lama tidak diubah.' })
  }

  return (
    <>
      <PageHeader title="Tarif marketplace" sub="Ubah tarif satu platform, lalu hitung ulang semua produk di platform itu. Platform lain tidak tersentuh." />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card className="p-5 sm:p-6">
          <CardHead title="Pilih platform" sub="Jumlah produk dan tarif tersimpan" />
          <div className="mt-4 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Platform">
            {PLATFORMS.map((p) => {
              const active = p === platform
              const f = data.fees[p]
              return (
                <motion.button
                  key={p}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setPlatform(p)
                    setResult(null)
                  }}
                  className={cx('relative rounded-[20px] p-3.5 text-left ring-1 transition-colors', active ? 'bg-ice/60 ring-2 ring-brand' : 'bg-white ring-line hover:bg-canvas')}
                >
                  <span className="flex items-center gap-2 text-[14px] font-bold">
                    <PlatformDot platform={p} className="h-2.5 w-2.5" />
                    {p}
                  </span>
                  <span className="mt-1 block text-[12px] text-muted">{count(p)} produk</span>
                  <span className="mt-0.5 block text-[12px] font-semibold text-ink/80">{f ? `${toFieldString(f.adminPct, true)}% + ${toFieldString(f.programPct, true)}% + ${rupiah(f.fixedFee)}` : 'Belum diatur'}</span>
                </motion.button>
              )
            })}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title={`Tarif ${platform}`} sub={saved ? 'Ubah angka sesuai pengumuman terbaru marketplace.' : 'Belum ada tarif tersimpan untuk platform ini.'} />
          <form
            className="mt-5 grid gap-4 sm:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault()
              askApply()
            }}
            noValidate
          >
            <Field label="Biaya admin" suffix="%" inputMode="decimal" value={form.adminPct} onChange={(e) => setForm({ ...form, adminPct: pctOnly(e.target.value) })} error={err('adminPct')} hint={saved ? `Sebelumnya ${toFieldString(saved.adminPct, true)}%` : undefined} />
            <Field label="Program / layanan" suffix="%" inputMode="decimal" value={form.programPct} onChange={(e) => setForm({ ...form, programPct: pctOnly(e.target.value) })} error={err('programPct')} hint={saved ? `Sebelumnya ${toFieldString(saved.programPct, true)}%` : 'Gratis ongkir, cashback, dll.'} />
            <Field label="Biaya tetap / pesanan" prefix="Rp" inputMode="numeric" value={form.fixedFee} onChange={(e) => setForm({ ...form, fixedFee: digitsOnly(e.target.value) })} error={err('fixedFee')} hint={saved ? `Sebelumnya ${rupiah(saved.fixedFee)}` : undefined} />

            <div className="flex flex-col gap-2 sm:col-span-3 sm:flex-row">
              <Button type="submit" icon={<RefreshCw size={16} />} disabled={count(platform) === 0 || unchanged} className="sm:flex-1">
                Terapkan ke Semua Produk di Platform Ini
              </Button>
              <Button type="button" variant="secondary" icon={<Save size={16} />} onClick={saveOnly} disabled={unchanged}>
                Simpan tarif saja
              </Button>
            </div>
            <p className="text-[12px] text-muted sm:col-span-3">
              {count(platform) === 0
                ? `Belum ada produk ${platform}. Tarif bisa disimpan untuk produk berikutnya.`
                : unchanged
                  ? 'Tarif sama dengan yang tersimpan. Ubah salah satu angka untuk menghitung ulang.'
                  : `Akan menghitung ulang ${count(platform)} produk ${platform}. Kamu akan melihat pratinjau sebelum perubahan diterapkan.`}
            </p>
          </form>
        </Card>
      </div>

      <AnimatePresence>{result && <ResultPanel key={result.platform + result.rows.length + JSON.stringify(result.after)} s={result} />}</AnimatePresence>

      <Modal open={!!preview} onClose={() => setPreview(null)} labelledBy="fee-confirm">
        {preview && (
          <>
            <h2 id="fee-confirm" className="pr-10 text-[20px] font-bold tracking-tight">
              Terapkan tarif baru {preview.platform}?
            </h2>
            <p className="mt-2 text-[14px] text-muted">
              {preview.before ? `${toFieldString(preview.before.adminPct, true)}% + ${toFieldString(preview.before.programPct, true)}% + ${rupiah(preview.before.fixedFee)}` : 'Tarif lama per produk'}
              <ArrowRight size={14} className="mx-1.5 inline -translate-y-px" />
              <b className="text-ink">
                {toFieldString(preview.after.adminPct, true)}% + {toFieldString(preview.after.programPct, true)}% + {rupiah(preview.after.fixedFee)}
              </b>
            </p>
            <ul data-lenis-prevent className="mt-4 max-h-[40vh] divide-y divide-line overflow-y-auto rounded-[18px] ring-1 ring-line">
              {preview.rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-3 text-[13px]">
                  <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
                  <span className="tabular text-muted line-through">{rupiah(r.before, { sign: true })}</span>
                  <ArrowRight size={13} className="shrink-0 text-muted" />
                  <span className={cx('tabular w-24 text-right font-bold', r.after < 0 ? 'text-bad' : r.afterMargin < 10 ? 'text-warn' : 'text-good')}>{rupiah(r.after, { sign: true })}</span>
                </li>
              ))}
            </ul>
            {preview.becameLoss.length > 0 && (
              <p className="mt-3 flex gap-2 rounded-[16px] bg-bad-soft px-4 py-3 text-[13px] font-medium text-bad" role="alert">
                <TriangleAlert size={16} className="mt-px shrink-0" />
                {preview.becameLoss.length} produk akan berubah jadi rugi: {preview.becameLoss.join(', ')}.
              </p>
            )}
            <div className="mt-6 flex gap-2">
              <Button block variant="secondary" onClick={() => setPreview(null)}>
                Batal
              </Button>
              <Button block icon={<CheckCircle2 size={16} />} onClick={confirmApply}>
                Ya, terapkan
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  )
}

function ResultPanel({ s }: { s: FeeChangeSummary }) {
  const stats = [
    { label: 'Produk diperbarui', value: s.rows.length, tone: 'text-brand' },
    { label: 'Untungnya turun', value: s.decreased, tone: 'text-warn' },
    { label: 'Menjadi rugi', value: s.becameLoss.length, tone: 'text-bad' },
    { label: 'Masih untung', value: s.stillProfitable, tone: 'text-good' },
  ]
  return (
    <motion.section id="fee-result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ type: 'spring', stiffness: 220, damping: 26 }} className="mt-4" aria-live="polite">
      <Card className="p-5 sm:p-6">
        <CardHead title={`Hasil hitung ulang ${s.platform}`} sub="Produk di platform lain tidak diubah." />
        <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {stats.map((x) => (
            <div key={x.label} className="rounded-[20px] bg-canvas p-4">
              <CountUp value={x.value} format="int" className={cx('block text-[28px] font-bold tracking-tight', x.tone)} />
              <span className="text-[12px] font-medium text-muted">{x.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-[13px]">
            <thead className="text-[12px] text-muted">
              <tr>
                <th className="py-2 font-semibold">Produk</th>
                <th className="py-2 text-right font-semibold">Sebelum</th>
                <th className="py-2 text-right font-semibold">Sesudah</th>
                <th className="py-2 text-right font-semibold">Selisih</th>
              </tr>
            </thead>
            <tbody>
              {s.rows.map((r) => (
                <tr key={r.id} className="border-t border-line">
                  <td className="py-2.5 font-semibold">{r.name}</td>
                  <td className="tabular py-2.5 text-right text-muted">{rupiah(r.before, { sign: true })}</td>
                  <td className={cx('tabular py-2.5 text-right font-bold', r.after < 0 ? 'text-bad' : r.afterMargin < 10 ? 'text-warn' : 'text-good')}>{rupiah(r.after, { sign: true })}</td>
                  <td className="tabular py-2.5 text-right">
                    <span className={cx('inline-flex items-center gap-1', r.after < r.before ? 'text-bad' : 'text-good')}>
                      {r.after < r.before && <TrendingDown size={13} />}
                      {rupiah(r.after - r.before, { sign: true })} · {percent(r.afterMargin)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </motion.section>
  )
}
