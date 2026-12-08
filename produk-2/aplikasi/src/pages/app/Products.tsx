import { AnimatePresence, motion } from 'framer-motion'
import { ArrowDownWideNarrow, Copy, FileSpreadsheet, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Drawer, PageHeader, PlatformDot, ProductDetail, Thumb } from '../../components/app'
import { useToast } from '../../components/toast'
import { Button, Card, EmptyState, IconButton, Modal, Segmented, Stagger, StatusPill, cx, staggerItem, toneText } from '../../components/ui'
import { byPlatform, rows } from '../../lib/analytics'
import { PLATFORMS, type ProfitStatus } from '../../lib/calc'
import { useReportExport } from '../../lib/useReportExport'
import { percent, rupiah } from '../../lib/format'
import type { Product } from '../../lib/types'
import { useApp } from '../../state/app'

type StatusFilter = 'all' | ProfitStatus
type Sort = 'profit-desc' | 'profit-asc' | 'margin-desc' | 'margin-asc' | 'name' | 'recent'

const SORTS: { value: Sort; label: string }[] = [
  { value: 'profit-desc', label: 'Untung tertinggi' },
  { value: 'profit-asc', label: 'Untung terendah' },
  { value: 'margin-desc', label: 'Margin tertinggi' },
  { value: 'margin-asc', label: 'Margin terendah' },
  { value: 'recent', label: 'Terakhir diubah' },
  { value: 'name', label: 'Nama A–Z' },
]

export default function Products() {
  const { data, deleteProduct, duplicateProduct, restoreProduct } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [platform, setPlatform] = useState<string>(params.get('platform') ?? 'all')
  const status = (params.get('status') as StatusFilter) ?? 'all'
  const [sort, setSort] = useState<Sort>('profit-desc')
  const [confirm, setConfirm] = useState<Product | null>(null)
  const openId = params.get('id')
  const setParam = (k: string, v: string | null) => {
    const n = new URLSearchParams(params)
    if (v == null || v === 'all') n.delete(k)
    else n.set(k, v)
    setParams(n, { replace: true })
  }

  const all = useMemo(() => rows(data.products), [data.products])
  const counts = useMemo(() => ({ all: all.length, profitable: all.filter((x) => x.r.status === 'profitable').length, low: all.filter((x) => x.r.status === 'low').length, loss: all.filter((x) => x.r.status === 'loss').length }), [all])
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const out = all.filter((x) => (platform === 'all' || x.p.platform === platform) && (status === 'all' || x.r.status === status) && (!needle || x.p.name.toLowerCase().includes(needle)))
    const by: Record<Sort, (a: (typeof all)[number], b: (typeof all)[number]) => number> = {
      'profit-desc': (a, b) => b.r.profit - a.r.profit,
      'profit-asc': (a, b) => a.r.profit - b.r.profit,
      'margin-desc': (a, b) => b.r.margin - a.r.margin,
      'margin-asc': (a, b) => a.r.margin - b.r.margin,
      name: (a, b) => a.p.name.localeCompare(b.p.name, 'id'),
      recent: (a, b) => b.p.updatedAt.localeCompare(a.p.updatedAt),
    }
    return out.sort(by[sort])
  }, [all, q, platform, status, sort])
  const plats = useMemo(() => byPlatform(all), [all])
  const open = openId ? data.products.find((p) => p.id === openId) : undefined

  const edit = (id: string) => nav(`/app/kalkulator?id=${id}`)
  const dup = (id: string) => {
    const c = duplicateProduct(id)
    if (c) toast({ tone: 'success', title: 'Produk diduplikasi', text: c.name })
  }
  const doDelete = () => {
    if (!confirm) return
    const p = deleteProduct(confirm.id)
    setConfirm(null)
    if (openId === confirm.id) setParam('id', null)
    if (p) setUndo(p)
  }
  const [undo, setUndo] = useState<Product | null>(null)
  const clearUndo = useCallback(() => setUndo(null), [])

  const exportList = list.map((x) => x.p)
  const report = useReportExport()
  const STATUS_NAME = { profitable: 'untung sehat', low: 'margin tipis', loss: 'rugi' } as const
  const scopeParts = [platform !== 'all' && platform, status !== 'all' && STATUS_NAME[status], q.trim() && `cari "${q.trim()}"`].filter(Boolean)
  const exportScope = scopeParts.length ? `Filter: ${scopeParts.join(', ')}` : 'Semua produk'

  return (
    <>
      <PageHeader
        title="Daftar produk"
        sub={`${counts.all} produk · ${counts.loss} merugi · ${counts.low} margin tipis`}
        actions={
          <>
            <Button variant="secondary" size="sm" icon={<FileSpreadsheet size={15} />} onClick={() => report.run(exportList, exportScope)} disabled={!exportList.length || report.busy}>
              {report.busy ? 'Menyusun laporan…' : 'Laporan Excel'}
            </Button>
            <Button size="sm" icon={<Plus size={15} />} onClick={() => nav('/app/kalkulator')}>
              Tambah Produk
            </Button>
          </>
        }
      />

      {all.length === 0 ? (
        <Card>
          <EmptyState icon={<Package size={24} />} title="Belum ada produk" text="Hitung produk di kalkulator lalu tekan Simpan Produk. Produk akan muncul di sini." action={<Button onClick={() => nav('/app/kalkulator')} icon={<Plus size={16} />}>Tambah Produk</Button>} />
        </Card>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
            <label className="flex h-12 items-center gap-2.5 rounded-full bg-white px-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand lg:w-72">
              <Search size={16} className="text-muted" />
              <span className="sr-only">Cari produk</span>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama produk…" className="h-full w-full bg-transparent text-[14px] font-medium outline-none" />
            </label>
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              <select aria-label="Filter marketplace" value={platform} onChange={(e) => setPlatform(e.target.value)} className="h-12 shrink-0 rounded-full bg-white px-4 text-[13px] font-semibold outline-none ring-1 ring-line focus:ring-2 focus:ring-brand">
                <option value="all">Semua marketplace</option>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <label className="relative flex h-12 shrink-0 items-center rounded-full bg-white pl-4 ring-1 ring-line focus-within:ring-2 focus-within:ring-brand">
                <ArrowDownWideNarrow size={15} className="text-muted" />
                <span className="sr-only">Urutkan</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-full bg-transparent pl-2 pr-4 text-[13px] font-semibold outline-none">
                  {SORTS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="max-w-full overflow-x-auto no-scrollbar">
            <Segmented
              id="status"
              value={status}
              onChange={(v) => setParam('status', v)}
              options={[
                { value: 'all', label: `Semua ${counts.all}` },
                { value: 'profitable', label: `Profitable ${counts.profitable}` },
                { value: 'low', label: `Low ${counts.low}` },
                { value: 'loss', label: `Loss ${counts.loss}` },
              ]}
            />
            </div>
          </div>

          {list.length === 0 ? (
            <Card>
              <EmptyState icon={<Search size={22} />} title="Tidak ada yang cocok" text="Ubah kata kunci atau filter untuk melihat produk lain." />
            </Card>
          ) : (
            <>
              {/* Tabel desktop */}
              <Card className="hidden overflow-hidden md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left">
                    <thead className="bg-[#F8FAFC] text-[12px] text-muted">
                      <tr>
                        <th className="px-6 py-3.5 font-semibold">Nama Produk</th>
                        <th className="px-3 py-3.5 font-semibold">Marketplace</th>
                        <th className="px-3 py-3.5 text-right font-semibold">Harga Jual</th>
                        <th className="px-3 py-3.5 text-right font-semibold">Untung Bersih</th>
                        <th className="px-3 py-3.5 text-right font-semibold">Margin</th>
                        <th className="px-3 py-3.5 font-semibold">Status</th>
                        <th className="px-6 py-3.5 text-right font-semibold">
                          <span className="sr-only">Aksi</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <AnimatePresence initial={false}>
                        {list.map((x, i) => (
                          <motion.tr
                            key={x.p.id}
                            layout
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setParam('id', x.p.id)}
                            className={cx('cursor-pointer border-t border-line text-[14px] transition-colors hover:bg-[#F6F9FF]', openId === x.p.id && 'bg-[#EEF4FF]')}
                          >
                            <td className="px-6 py-3.5">
                              <span className="flex items-center gap-3">
                                <Thumb name={x.p.name} i={i} />
                                <button type="button" className="text-left font-semibold hover:text-brand" onClick={(e) => { e.stopPropagation(); setParam('id', x.p.id) }}>
                                  {x.p.name}
                                </button>
                              </span>
                            </td>
                            <td className="px-3 py-3.5 text-[13px] text-muted">
                              <span className="flex items-center gap-2">
                                <PlatformDot platform={x.p.platform} />
                                {x.p.platform}
                              </span>
                            </td>
                            <td className="tabular px-3 py-3.5 text-right">{rupiah(x.p.price)}</td>
                            <td className={cx('tabular px-3 py-3.5 text-right font-bold', toneText(x.r.status))}>{rupiah(x.r.profit, { sign: true })}</td>
                            <td className={cx('tabular px-3 py-3.5 text-right font-semibold', x.r.status !== 'profitable' && toneText(x.r.status))}>{percent(x.r.margin)}</td>
                            <td className="px-3 py-3.5">
                              <StatusPill status={x.r.status} />
                            </td>
                            <td className="px-6 py-3.5" onClick={(e) => e.stopPropagation()}>
                              <span className="flex justify-end gap-1">
                                <IconButton label={`Edit ${x.p.name}`} onClick={() => edit(x.p.id)} className="h-9 w-9">
                                  <Pencil size={15} />
                                </IconButton>
                                <IconButton label={`Duplikasi ${x.p.name}`} onClick={() => dup(x.p.id)} className="h-9 w-9">
                                  <Copy size={15} />
                                </IconButton>
                                <IconButton label={`Hapus ${x.p.name}`} onClick={() => setConfirm(x.p)} className="h-9 w-9 text-bad hover:bg-bad-soft hover:text-bad">
                                  <Trash2 size={15} />
                                </IconButton>
                              </span>
                            </td>
                          </motion.tr>
                        ))}
                      </AnimatePresence>
                    </tbody>
                  </table>
                </div>
              </Card>

              {/* Kartu mobile */}
              <ul className="flex flex-col gap-2.5 md:hidden">
                <AnimatePresence initial={false}>
                  {list.map((x, i) => (
                    <motion.li key={x.p.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -30 }}>
                      <motion.button type="button" whileTap={{ scale: 0.98 }} onClick={() => setParam('id', x.p.id)} className="flex w-full items-center gap-3 rounded-[22px] bg-white p-3.5 text-left shadow-card">
                        <Thumb name={x.p.name} i={i} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-bold">{x.p.name}</span>
                          <span className="mt-0.5 flex items-center gap-1.5 text-[12px] text-muted">
                            <PlatformDot platform={x.p.platform} /> {x.p.platform} · {rupiah(x.p.price)}
                          </span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className={cx('tabular block text-[14px] font-bold', toneText(x.r.status))}>{rupiah(x.r.profit, { sign: true })}</span>
                          <span className="block text-[12px] font-semibold text-muted">{percent(x.r.margin)}</span>
                        </span>
                      </motion.button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </>
          )}

          <Stagger className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {plats.map((pl) => (
              <Card key={pl.platform} lift variants={staggerItem} className="p-4 sm:p-5">
                <button type="button" className="w-full text-left" onClick={() => setPlatform(platform === pl.platform ? 'all' : pl.platform)} aria-pressed={platform === pl.platform}>
                  <span className="flex items-center gap-2">
                    <PlatformDot platform={pl.platform} className="h-2.5 w-2.5" />
                    <span className="flex-1 truncate text-[14px] font-bold">{pl.platform}</span>
                    <span className="text-[12px] text-muted">{pl.count} produk</span>
                  </span>
                  <span className={cx('tabular mt-2 block text-[20px] font-bold tracking-tight sm:text-[22px]', pl.profit < 0 && 'text-bad')}>{rupiah(pl.profit)}</span>
                  <span className="text-[12px] text-muted">total untung per unit · margin {percent(pl.margin)}</span>
                </button>
              </Card>
            ))}
          </Stagger>
        </>
      )}

      <Drawer open={!!open} onClose={() => setParam('id', null)} label={open ? `Detail ${open.name}` : 'Detail produk'}>
        {open && <ProductDetail p={open} history={data.history} onClose={() => setParam('id', null)} onEdit={() => edit(open.id)} onDuplicate={() => dup(open.id)} onDelete={() => setConfirm(open)} />}
      </Drawer>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} labelledBy="del-title">
        <h2 id="del-title" className="pr-10 text-[20px] font-bold tracking-tight">
          Hapus {confirm?.name}?
        </h2>
        <p className="mt-2 text-[14px] text-muted">Produk dan perhitungannya dihapus dari daftar. Riwayat lama tetap tercatat.</p>
        <div className="mt-6 flex gap-2">
          <Button block variant="secondary" onClick={() => setConfirm(null)}>
            Batal
          </Button>
          <Button
            block
            variant="danger"
            icon={<Trash2 size={16} />}
            onClick={doDelete}
          >
            Hapus Produk
          </Button>
        </div>
      </Modal>
      {/* Batalkan hapus: tersedia 6 detik setelah menghapus */}
      <UndoBar p={undo} onUndo={(p) => { restoreProduct(p); setUndo(null); toast({ tone: 'success', title: 'Produk dikembalikan', text: p.name }) }} onDone={clearUndo} />
    </>
  )
}

function UndoBar({ p, onUndo, onDone }: { p: Product | null; onUndo: (p: Product) => void; onDone: () => void }) {
  useEffect(() => {
    if (!p) return
    const t = setTimeout(onDone, 6000)
    return () => clearTimeout(t)
  }, [p, onDone])
  return (
    <AnimatePresence>
      {p && (
        <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 30 }} className="fixed inset-x-0 bottom-[calc(84px+max(10px,env(safe-area-inset-bottom)))] z-50 flex justify-center px-4 lg:bottom-6">
          <div className="flex items-center gap-4 rounded-full bg-ink py-2 pl-5 pr-2 text-[13px] text-white shadow-lift">
            <span className="truncate">{p.name} dihapus</span>
            <button type="button" onClick={() => onUndo(p)} className="h-9 rounded-full bg-white/10 px-4 font-bold text-gold hover:bg-white/20">
              Batalkan
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
