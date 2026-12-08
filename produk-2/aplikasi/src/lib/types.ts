import type { CalcInput, Platform } from './calc'

export interface Product extends CalcInput {
  id: string
  name: string
  platform: Platform
  createdAt: string
  updatedAt: string
}

export interface FeeSetting {
  adminPct: number
  programPct: number
  fixedFee: number
}

export type HistoryKind = 'create' | 'update' | 'duplicate' | 'delete' | 'fee'

export interface HistoryEntry {
  id: string
  at: string
  kind: HistoryKind
  title: string
  detail: string
  productId?: string
  profit?: number
  margin?: number
  /** Untung sebelum perubahan (hanya untuk entri perubahan tarif per produk). */
  before?: number
}

export interface User {
  id: string
  email: string
  name: string
  shop: string
  createdAt: string
  demo?: boolean
}

export interface UserData {
  products: Product[]
  fees: Partial<Record<Platform, FeeSetting>>
  history: HistoryEntry[]
}

export interface FeeChangeSummary {
  platform: Platform
  before: FeeSetting | null
  after: FeeSetting
  rows: { id: string; name: string; before: number; after: number; afterMargin: number }[]
  decreased: number
  becameLoss: string[]
  stillProfitable: number
}
