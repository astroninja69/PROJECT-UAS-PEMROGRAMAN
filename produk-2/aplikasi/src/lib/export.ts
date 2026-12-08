import type { ReportInput } from './report'

function download(name: string, content: BlobPart, type: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const stamp = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Laporan Excel (.xlsx) lengkap: ringkasan, grafik + penjelasan, data produk, keterangan; logo sebagai watermark. */
export async function exportReport(input: ReportInput) {
  const { buildReport } = await import('./report')
  const blob = await buildReport(input)
  download(`laporan-sisa-untung-${stamp()}.xlsx`, blob, blob.type)
}
