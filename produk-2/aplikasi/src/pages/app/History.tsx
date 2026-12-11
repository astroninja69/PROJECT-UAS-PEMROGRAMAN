import { AnimatePresence, motion } from 'framer-motion'
import { Copy, History as HistoryIcon, Pencil, Percent, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/app'
import { useToast } from '../../components/toast'
import { Button, Card, EmptyState, Modal, Segmented, cx } from '../../components/ui'
import { dateShort, percent, relativeTime, rupiah } from '../../lib/format'
import type { HistoryKind } from '../../lib/types'
import { useApp } from '../../state/app'

const KIND: Record<HistoryKind, { label: string; icon: typeof Plus; cls: string }> = {
  create: { label: 'Dibuat', icon: Plus, cls: 'bg-ice text-brand' },
  update: { label: 'Diubah', icon: Pencil, cls: 'bg-canvas text-navy' },
  duplicate: { label: 'Duplikat', icon: Copy, cls: 'bg-cream text-warn' },
  delete: { label: 'Dihapus', icon: Trash2, cls: 'bg-bad-soft text-bad' },
  fee: { label: 'Tarif', icon: Percent, cls: 'bg-good-soft text-good' },
}

type Filter = 'all' | 'product' | 'fee' | 'delete'

export default function History() {
  const { data, clearHistory } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const [filter, setFilter] = useState<Filter>('all')
  const [confirm, setConfirm] = useState(false)
  const exists = (id?: string) => !!id && data.products.some((p) => p.id === id)

  const list = useMemo(
    () =>
      data.history.filter((h) => {
        if (filter === 'all') return true
        if (filter === 'fee') return h.kind === 'fee'
        if (filter === 'delete') return h.kind === 'delete'
        return h.kind === 'create' || h.kind === 'update' || h.kind === 'duplicate'
      }),
    [data.history, filter],
  )

  const groups = useMemo(() => {
    const out: { day: string; items: typeof list }[] = []
    for (const h of list) {
      const day = dateShort(h.at)
      const g = out[out.length - 1]
      if (g && g.day === day) g.items.push(h)
      else out.push({ day, items: [h] })
    }
    return out
  }, [list])

  return (
    <>
      <PageHeader
        title="Riwayat perhitungan"
        sub={`${data.history.length} catatan tersimpan di akunmu`}
        actions={
          <Button variant="secondary" size="sm" icon={<Trash2 size={15} />} onClick={() => setConfirm(true)} disabled={!data.history.length}>
            Hapus riwayat
          </Button>
        }
      />

      {data.history.length === 0 ? (
        <Card>
          <EmptyState icon={<HistoryIcon size={24} />} title="Belum ada riwayat" text="Setiap kali kamu menyimpan, mengubah, menduplikasi produk, atau memperbarui tarif, catatannya muncul di sini." action={<Button icon={<Plus size={16} />} onClick={() => nav('/app/kalkulator')}>Hitung produk</Button>} />
        </Card>
      ) : (
        <>
          <Segmented
            id="hist"
            className="mb-4"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'Semua' },
              { value: 'product', label: 'Produk' },
              { value: 'fee', label: 'Tarif' },
              { value: 'delete', label: 'Dihapus' },
            ]}
          />
          {groups.length === 0 ? (
            <Card>
              <EmptyState icon={<HistoryIcon size={22} />} title="Tidak ada catatan" text="Belum ada catatan untuk filter ini." />
            </Card>
          ) : (
            <div className="flex flex-col gap-4">
              {groups.map((g) => (
                <Card key={g.day} className="p-2 sm:p-3">
                  <p className="px-3 pb-1 pt-2 text-[12px] font-bold uppercase tracking-wide text-muted">{g.day}</p>
                  <ul>
                    <AnimatePresence initial={false}>
                      {g.items.map((h) => {
                        const K = KIND[h.kind]
                        const link = exists(h.productId)
                        const Row = link ? motion.button : motion.div
                        return (
                          <motion.li key={h.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                            <Row
                              {...(link ? { type: 'button' as const, onClick: () => nav(`/app/produk?id=${h.productId}`) } : {})}
                              className={cx('flex w-full items-center gap-3 rounded-[18px] px-3 py-3 text-left', link && 'transition-colors hover:bg-canvas')}
                            >
                              <span className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-full', K.cls)}>
                                <K.icon size={17} />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-[14px] font-semibold">{h.title}</span>
                                <span className="block truncate text-[12px] text-muted">
                                  {K.label} · {h.detail}
                                </span>
                              </span>
                              <span className="shrink-0 text-right">
                                {h.profit != null ? (
                                  <>
                                    <span className={cx('tabular block text-[13px] font-bold', h.profit < 0 ? 'text-bad' : 'text-good')}>
                                      {h.before != null && <span className="mr-1.5 font-medium text-muted line-through">{rupiah(h.before, { sign: true })}</span>}
                                      {rupiah(h.profit, { sign: true })}
                                    </span>
                                    <span className="block text-[11px] text-muted">
                                      {h.margin != null && `${percent(h.margin)} · `}
                                      {relativeTime(h.at)}
                                    </span>
                                  </>
                                ) : (
                                  <span className="block text-[11px] text-muted">
                                    {h.margin != null && `rata-rata ${percent(h.margin)} · `}
                                    {relativeTime(h.at)}
                                  </span>
                                )}
                              </span>
                            </Row>
                          </motion.li>
                        )
                      })}
                    </AnimatePresence>
                  </ul>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Modal open={confirm} onClose={() => setConfirm(false)} labelledBy="hist-del">
        <h2 id="hist-del" className="pr-10 text-[20px] font-bold tracking-tight">
          Hapus semua riwayat?
        </h2>
        <p className="mt-2 text-[14px] text-muted">{data.history.length} catatan akan dihapus. Produk dan tarif tidak berubah, tetapi grafik tren bulanan akan kosong untuk bulan-bulan sebelumnya.</p>
        <div className="mt-6 flex gap-2">
          <Button block variant="secondary" onClick={() => setConfirm(false)}>
            Batal
          </Button>
          <Button
            block
            variant="danger"
            icon={<Trash2 size={16} />}
            onClick={() => {
              clearHistory()
              setConfirm(false)
              toast({ tone: 'success', title: 'Riwayat dihapus' })
            }}
          >
            Hapus riwayat
          </Button>
        </div>
      </Modal>
    </>
  )
}
