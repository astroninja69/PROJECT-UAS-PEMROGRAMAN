import { calculate, PLATFORMS, type CalcResult, type Platform } from './calc'
import { percent, rupiah } from './format'
import type { HistoryEntry, Product } from './types'

export interface Row {
  p: Product
  r: CalcResult
}

export function rows(products: Product[]): Row[] {
  return products.map((p) => ({ p, r: calculate(p) }))
}

export function summary(list: Row[]) {
  const n = list.length
  const totalProfit = list.reduce((s, x) => s + Math.round(x.r.profit), 0)
  const avgMargin = n ? list.reduce((s, x) => s + x.r.margin, 0) / n : 0
  const loss = list.filter((x) => x.r.status === 'loss')
  const low = list.filter((x) => x.r.status === 'low')
  const profitable = list.filter((x) => x.r.status === 'profitable')
  const feeShare = n ? list.reduce((s, x) => s + x.r.marketplaceTotal / x.p.price, 0) / n * 100 : 0
  const sorted = [...list].sort((a, b) => b.r.profit - a.r.profit)
  return { n, totalProfit, avgMargin, loss, low, profitable, feeShare, best: sorted[0], worst: sorted[sorted.length - 1], sorted }
}

export function byPlatform(list: Row[]) {
  return PLATFORMS.map((platform) => {
    const items = list.filter((x) => x.p.platform === platform)
    return {
      platform,
      count: items.length,
      profit: items.reduce((s, x) => s + Math.round(x.r.profit), 0),
      margin: items.length ? items.reduce((s, x) => s + x.r.margin, 0) / items.length : 0,
      feeShare: items.length ? (items.reduce((s, x) => s + x.r.marketplaceTotal / x.p.price, 0) / items.length) * 100 : 0,
    }
  }).filter((x) => x.count > 0)
}

export const PLATFORM_COLOR: Record<Platform, string> = {
  Shopee: '#F2683C',
  Tokopedia: '#16A34A',
  'TikTok Shop': '#1F2937',
  Lazada: '#2E3BB8',
  Lainnya: '#8A97AB',
}

export function marginBuckets(list: Row[]) {
  const b = [
    { name: '≥ 15%', count: 0, color: '#16834A' },
    { name: '10–15%', count: 0, color: '#7FD3A0' },
    { name: '0–10%', count: 0, color: '#FFB84D' },
    { name: 'Rugi', count: 0, color: '#DC4545' },
  ]
  for (const x of list) {
    if (x.r.profit < 0) b[3].count++
    else if (x.r.margin < 10) b[2].count++
    else if (x.r.margin < 15) b[1].count++
    else b[0].count++
  }
  return b
}

/**
 * Rata-rata margin per bulan, 6 bulan terakhir, dari riwayat perhitungan.
 * Bulan berjalan memakai kondisi produk saat ini.
 */
export function monthlyTrend(history: HistoryEntry[], list: Row[], now = new Date()) {
  const out: { month: string; margin: number | null; profit: number | null }[] = []
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const label = d.toLocaleDateString('id-ID', { month: 'short' })
    if (i === 0) {
      const s = summary(list)
      out.push({ month: label, margin: list.length ? round1(s.avgMargin) : null, profit: list.length ? s.totalProfit : null })
      continue
    }
    const items = history.filter((h) => {
      const t = new Date(h.at)
      return h.margin != null && t.getFullYear() === d.getFullYear() && t.getMonth() === d.getMonth()
    })
    const withProfit = items.filter((h) => h.profit != null)
    out.push({
      month: label,
      margin: items.length ? round1(items.reduce((s, h) => s + (h.margin ?? 0), 0) / items.length) : null,
      profit: withProfit.length ? withProfit.reduce((s, h) => s + (h.profit ?? 0), 0) : null,
    })
  }
  return out
}

const round1 = (v: number) => Math.round(v * 10) / 10

export interface Insight {
  tone: 'info' | 'good' | 'warn' | 'bad'
  text: string
}

/** Insight disusun dari data pengguna, bukan teks statis. */
export function insights(list: Row[], history: HistoryEntry[]): Insight[] {
  if (!list.length) return []
  const s = summary(list)
  const out: Insight[] = []
  const bestMargin = [...list].sort((a, b) => b.r.margin - a.r.margin)[0]
  out.push({ tone: 'good', text: `${bestMargin.p.name} memiliki margin keuntungan ${percent(bestMargin.r.margin)}.` })
  const lastFee = history.find((h) => h.kind === 'fee' && !h.productId)
  for (const x of s.loss) {
    const afterFee = lastFee && history.some((h) => h.kind === 'fee' && h.productId === x.p.id && h.at === lastFee.at)
    out.push({
      tone: 'bad',
      text: `${x.p.name} mengalami kerugian ${rupiah(Math.abs(x.r.profit))} per unit${afterFee ? ' setelah perubahan tarif marketplace' : ''}.${breakEven(x.p) ? ` Impas di harga ${rupiah(breakEven(x.p)!)}.` : ''}`,
    })
  }
  out.push({ tone: 'warn', text: `Biaya marketplace mengambil rata-rata ${percent(s.feeShare)} dari harga jual produk.` })
  for (const x of s.low) out.push({ tone: 'warn', text: `${x.p.name} hanya menyisakan margin ${percent(x.r.margin)}; di bawah ambang sehat 10%.` })
  const plats = byPlatform(list)
  if (plats.length > 1) {
    const top = [...plats].sort((a, b) => b.margin - a.margin)[0]
    out.push({ tone: 'info', text: `${top.platform} memberi margin rata-rata tertinggi: ${percent(top.margin)} dari ${top.count} produk.` })
  }
  return out
}

/** Harga impas (untung = 0). */
export function breakEven(p: Product): number | null {
  const keep = 1 - (p.adminPct + p.programPct) / 100
  if (keep <= 0) return null
  return Math.ceil(p.discount + (p.cost + p.packaging + p.ads + p.fixedFee) / keep - 1e-9)
}
