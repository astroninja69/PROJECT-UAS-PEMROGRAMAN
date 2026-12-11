/**
 * Perhitungan untung Sisa Untung.
 * Semua fungsi murni: tidak membaca storage, mudah diuji.
 */

export type Platform = 'Shopee' | 'Tokopedia' | 'TikTok Shop' | 'Lazada' | 'Lainnya'
export const PLATFORMS: Platform[] = ['Shopee', 'Tokopedia', 'TikTok Shop', 'Lazada', 'Lainnya']

export interface CalcInput {
  price: number // harga jual (Rp)
  discount: number // diskon / voucher toko per unit (Rp)
  cost: number // modal per unit (Rp)
  adminPct: number // % dari harga setelah diskon
  programPct: number // % dari harga setelah diskon
  fixedFee: number // biaya tetap per pesanan (Rp)
  packaging: number // kemasan per unit (Rp)
  ads: number // iklan per unit terjual (Rp)
  target: number // target untung per unit (Rp)
}

export interface CalcResult {
  priceAfterDiscount: number
  adminFee: number
  programFee: number
  marketplaceTotal: number
  received: number
  operationalTotal: number
  profit: number
  margin: number // persen, terhadap harga jual
  minPrice: number | null // null bila potongan persen >= 100%
  status: ProfitStatus
}

export type ProfitStatus = 'profitable' | 'low' | 'loss'

/** Margin di bawah angka ini (tapi tidak rugi) dianggap perlu diperhatikan. */
export const LOW_MARGIN_THRESHOLD = 10

export type FieldErrors = Partial<Record<keyof CalcInput, string>>

/** Validasi input. Mengembalikan pesan per field; kosong artinya valid. */
export function validate(input: Partial<Record<keyof CalcInput, number | null>>): FieldErrors {
  const e: FieldErrors = {}
  const nonNeg: (keyof CalcInput)[] = ['discount', 'cost', 'adminPct', 'programPct', 'fixedFee', 'packaging', 'ads', 'target']
  if (input.price == null) e.price = 'Harga jual wajib diisi.'
  else if (input.price <= 0) e.price = 'Harga jual harus lebih dari 0.'
  if (input.cost == null) e.cost = 'Modal per unit wajib diisi.'
  for (const k of nonNeg) {
    const v = input[k]
    if (v != null && v < 0 && !e[k]) e[k] = 'Tidak boleh negatif.'
  }
  if (input.price != null && input.price > 0 && input.discount != null && input.discount >= input.price)
    e.discount = 'Diskon harus lebih kecil dari harga jual.'
  for (const k of ['adminPct', 'programPct'] as const) {
    const v = input[k]
    if (v != null && v > 100) e[k] = 'Maksimal 100%.'
  }
  const pctSum = (input.adminPct ?? 0) + (input.programPct ?? 0)
  if (pctSum >= 100 && !e.adminPct && !e.programPct) e.programPct = 'Total admin + program harus di bawah 100%.'
  return e
}

export function statusOf(profit: number, margin: number): ProfitStatus {
  if (profit < 0) return 'loss'
  if (margin < LOW_MARGIN_THRESHOLD) return 'low'
  return 'profitable'
}

/**
 * Harga jual minimum agar untung bersih >= target.
 * Untung = (P - D)(1 - a - p) - F - (modal + kemasan + iklan)
 * => P = D + (operasional + F + target) / (1 - a - p)
 * Dibulatkan ke atas ke rupiah penuh.
 */
export function minimumPrice(i: Omit<CalcInput, 'price'>): number | null {
  const keep = 1 - (i.adminPct + i.programPct) / 100
  if (keep <= 0) return null
  const needed = i.cost + i.packaging + i.ads + i.fixedFee + i.target
  return Math.ceil(i.discount + needed / keep - 1e-9)
}

export function calculate(i: CalcInput): CalcResult {
  const priceAfterDiscount = i.price - i.discount
  const adminFee = (priceAfterDiscount * i.adminPct) / 100
  const programFee = (priceAfterDiscount * i.programPct) / 100
  const marketplaceTotal = adminFee + programFee + i.fixedFee
  const received = priceAfterDiscount - marketplaceTotal
  const operationalTotal = i.cost + i.packaging + i.ads
  const profit = received - operationalTotal
  const margin = i.price > 0 ? (profit / i.price) * 100 : 0
  return {
    priceAfterDiscount,
    adminFee,
    programFee,
    marketplaceTotal,
    received,
    operationalTotal,
    profit,
    margin,
    minPrice: minimumPrice(i),
    status: statusOf(Math.round(profit), margin),
  }
}

/** Ubah string input (format Indonesia, mis. "50.000" atau "12,5") menjadi angka; kosong -> null. */
export function parseNumber(raw: string): number | null {
  const s = raw.trim()
  if (!s) return null
  // Rupiah: titik pemisah ribuan, koma desimal
  const normalized = s.replace(/\s|Rp/gi, '').replace(/\./g, '').replace(',', '.')
  if (!/^-?\d*(\.\d+)?$/.test(normalized) || normalized === '' || normalized === '-') return NaN
  return Number(normalized)
}
