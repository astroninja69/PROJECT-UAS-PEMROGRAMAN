import { describe, expect, it } from 'vitest'
import { calculate, minimumPrice, parseNumber, validate, type CalcInput } from './calc'
import { rupiah, percent } from './format'

const kaos: CalcInput = { price: 50000, discount: 0, cost: 28000, adminPct: 12, programPct: 6, fixedFee: 1250, packaging: 1000, ads: 2000, target: 10000 }
const tote: CalcInput = { price: 37000, discount: 0, cost: 28500, adminPct: 12, programPct: 6, fixedFee: 1250, packaging: 1000, ads: 1500, target: 0 }

describe('calculate', () => {
  it('menghitung Kaos Polos sesuai contoh', () => {
    const r = calculate(kaos)
    expect(r.priceAfterDiscount).toBe(50000)
    expect(r.adminFee).toBe(6000)
    expect(r.programFee).toBe(3000)
    expect(r.marketplaceTotal).toBe(10250)
    expect(r.received).toBe(39750)
    expect(r.operationalTotal).toBe(31000)
    expect(r.profit).toBe(8750)
    expect(percent(r.margin)).toBe('17,5%')
    expect(r.status).toBe('profitable')
  })

  it('menandai Tote Bag rugi', () => {
    const r = calculate(tote)
    expect(r.profit).toBe(-1910)
    expect(rupiah(r.profit)).toBe('−Rp1.910')
    expect(percent(r.margin)).toBe('−5,2%')
    expect(r.status).toBe('loss')
  })

  it('persentase dihitung dari harga setelah diskon, tanpa double counting', () => {
    const r = calculate({ ...kaos, price: 189000, discount: 10000, cost: 98000, adminPct: 8.5, programPct: 4, fixedFee: 1000, packaging: 3000, ads: 8000 })
    expect(r.priceAfterDiscount).toBe(179000)
    expect(r.adminFee).toBeCloseTo(15215)
    expect(r.programFee).toBeCloseTo(7160)
    expect(Math.round(r.profit)).toBe(46625)
  })

  it('margin di bawah 10% berstatus low', () => {
    const r = calculate({ ...kaos, price: 65000, discount: 5000, cost: 38000, adminPct: 10, programPct: 5, fixedFee: 1500, ads: 6500 })
    expect(r.profit).toBe(4000)
    expect(r.status).toBe('low')
  })
})

describe('minimumPrice', () => {
  it('menghasilkan harga yang tepat mencapai target', () => {
    const p = minimumPrice(kaos)!
    expect(p).toBe(51525)
    expect(calculate({ ...kaos, price: p }).profit).toBeGreaterThanOrEqual(10000)
    expect(calculate({ ...kaos, price: p - 1 }).profit).toBeLessThan(10000)
  })
  it('memperhitungkan diskon', () => {
    const i = { ...kaos, discount: 5000 }
    const p = minimumPrice(i)!
    expect(calculate({ ...i, price: p }).profit).toBeGreaterThanOrEqual(10000)
    expect(calculate({ ...i, price: p - 1 }).profit).toBeLessThan(10000)
  })
  it('null bila potongan persen 100% atau lebih', () => {
    expect(minimumPrice({ ...kaos, adminPct: 60, programPct: 40 })).toBeNull()
  })
})

describe('validate & parseNumber', () => {
  it('mewajibkan harga dan modal', () => {
    const e = validate({ price: null, cost: null })
    expect(e.price).toBeTruthy()
    expect(e.cost).toBeTruthy()
  })
  it('menolak diskon >= harga dan persen berlebih', () => {
    expect(validate({ price: 1000, cost: 0, discount: 1000 }).discount).toBeTruthy()
    expect(validate({ price: 1000, cost: 0, adminPct: 60, programPct: 40 }).programPct).toBeTruthy()
  })
  it('membaca format Indonesia', () => {
    expect(parseNumber('50.000')).toBe(50000)
    expect(parseNumber('12,5')).toBe(12.5)
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('abc')).toBeNaN()
  })
})
