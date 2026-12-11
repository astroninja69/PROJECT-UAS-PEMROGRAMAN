const intFmt = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })
const pctFmt = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** Rp50.000 / −Rp1.910 (pembulatan ke rupiah penuh). */
export function rupiah(v: number, opts: { sign?: boolean } = {}): string {
  const r = Math.round(v)
  const abs = intFmt.format(Math.abs(r))
  if (r < 0) return `−Rp${abs}`
  return `${opts.sign && r > 0 ? '+' : ''}Rp${abs}`
}

/** 17,5% */
export function percent(v: number, opts: { sign?: boolean } = {}): string {
  const s = pctFmt.format(Math.abs(v))
  if (v < 0 && Math.abs(v) >= 0.05) return `−${s}%`
  return `${opts.sign && v > 0 ? '+' : ''}${s}%`
}

/** Angka biasa dengan pemisah ribuan Indonesia: 50.000 */
export function number(v: number): string {
  return intFmt.format(v)
}

/** Tampilan isi field: 50000 -> "50.000", 12.5 -> "12,5" */
export function toFieldString(v: number | null | undefined, decimals = false): string {
  if (v == null || Number.isNaN(v)) return ''
  if (decimals) return String(v).replace('.', ',')
  return intFmt.format(v)
}

/** Ringkas: 46.625 -> 46,6rb ; 1.250.000 -> 1,3jt */
export function compactRupiah(v: number): string {
  const a = Math.abs(v)
  const sign = v < 0 ? '−' : ''
  if (a >= 1_000_000) return `${sign}${pctFmt.format(a / 1_000_000)}jt`
  if (a >= 1_000) return `${sign}${pctFmt.format(a / 1_000)}rb`
  return `${sign}${intFmt.format(a)}`
}

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime())
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'baru saja'
  if (m < 60) return `${m} menit lalu`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} jam lalu`
  const d = Math.floor(h / 24)
  if (d === 1) return 'kemarin'
  if (d < 30) return `${d} hari lalu`
  return dateShort(iso)
}

export function dateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
