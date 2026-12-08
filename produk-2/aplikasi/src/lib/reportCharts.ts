/**
 * Grafik laporan Excel, digambar di <canvas> lalu disimpan sebagai PNG.
 * Setiap grafik memuat stempel logo Sisa Untung sebagai watermark.
 */
import { byPlatform, marginBuckets, summary, type Row } from './analytics'
import { compactRupiah, percent, rupiah } from './format'

const S = 2 // resolusi 2x agar tajam saat diperbesar di Excel
export const CHART_W = 1000
const FONT = '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif'
const C = { ink: '#0F1B2D', muted: '#5B6B82', line: '#E6ECF4', navy: '#142B4D', brand: '#2563EB', good: '#16834A', warn: '#D98A00', bad: '#DC4545' }

export interface Png {
  base64: string
  width: number
  height: number
}

type Ctx = CanvasRenderingContext2D

function make(w: number, h: number, transparent = false) {
  const c = document.createElement('canvas')
  c.width = w * S
  c.height = h * S
  const x = c.getContext('2d')!
  x.scale(S, S)
  if (!transparent) {
    x.fillStyle = '#fff'
    x.fillRect(0, 0, w, h)
  }
  x.textBaseline = 'alphabetic'
  return { c, x, w, h }
}

const out = (c: HTMLCanvasElement, w: number, h: number): Png => ({ base64: c.toDataURL('image/png').split(',')[1], width: w, height: h })

function font(x: Ctx, size: number, weight = 500) {
  x.font = `${weight} ${size}px ${FONT}`
}

function fit(x: Ctx, text: string, max: number) {
  if (x.measureText(text).width <= max) return text
  let t = text
  while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1)
  return t.trimEnd() + '…'
}

function rr(x: Ctx, X: number, Y: number, W: number, H: number, r: number) {
  if (W < 0) {
    X += W
    W = -W
  }
  r = Math.min(r, W / 2, H / 2)
  x.beginPath()
  x.moveTo(X + r, Y)
  x.arcTo(X + W, Y, X + W, Y + H, r)
  x.arcTo(X + W, Y + H, X, Y + H, r)
  x.arcTo(X, Y + H, X, Y, r)
  x.arcTo(X, Y, X + W, Y, r)
  x.closePath()
}

function hgrad(x: Ctx, x0: number, x1: number, a: string, b: string) {
  const g = x.createLinearGradient(x0, 0, Math.max(x1, x0 + 1), 0)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  return g
}

function vgrad(x: Ctx, y0: number, y1: number, a: string, b: string) {
  const g = x.createLinearGradient(0, y0, 0, Math.max(y1, y0 + 1))
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  return g
}

function niceTicks(min: number, max: number, n = 5) {
  if (min === max) max = min + 1
  const raw = (max - min) / n
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const t: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) t.push(Math.round(v * 1e6) / 1e6)
  return { lo, hi, t }
}

function heading(x: Ctx, title: string, sub: string) {
  font(x, 19, 700)
  x.fillStyle = C.ink
  x.fillText(title, 28, 40)
  font(x, 12.5, 500)
  x.fillStyle = C.muted
  x.fillText(sub, 28, 62)
}

/** Watermark kecil di pojok kanan bawah setiap grafik. */
function stamp(x: Ctx, w: number, h: number, mark: HTMLImageElement) {
  x.save()
  x.globalAlpha = 0.55
  font(x, 11, 700)
  const label = 'Sisa Untung'
  const tw = x.measureText(label).width
  x.drawImage(mark, w - 28 - tw - 22, h - 30, 16, 16)
  x.fillStyle = C.navy
  x.fillText(label, w - 28 - tw, h - 18)
  x.restore()
  // Logo besar transparan di tengah sebagai watermark latar.
  x.save()
  x.globalAlpha = 0.045
  const s = Math.min(h * 0.62, 260)
  x.drawImage(mark, w - s - 40, (h - s) / 2 + 10, s, s)
  x.restore()
}

function legend(x: Ctx, items: { label: string; fill: string | CanvasGradient }[], right: number, y: number) {
  font(x, 12, 600)
  let cx = right
  for (const it of [...items].reverse()) {
    const tw = x.measureText(it.label).width
    cx -= tw
    x.fillStyle = C.muted
    x.fillText(it.label, cx, y)
    cx -= 18
    x.fillStyle = it.fill
    rr(x, cx, y - 10, 12, 12, 4)
    x.fill()
    cx -= 18
  }
}

const STATUS_FILL: Record<string, [string, string]> = {
  profitable: ['#16834A', '#4ADE80'],
  low: ['#D98A00', '#FFD27A'],
  loss: ['#B91C1C', '#F87171'],
}

/** Header laporan: logo + judul di atas latar gradien. */
export function banner(mark: HTMLImageElement, owner: string, meta: string): Png {
  const { c, x, w, h } = make(CHART_W, 150)
  const g = x.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#0F1B2D')
  g.addColorStop(0.55, '#142B4D')
  g.addColorStop(1, '#2563EB')
  x.fillStyle = g
  rr(x, 0, 0, w, h, 22)
  x.fill()
  // watermark logo besar
  x.save()
  x.globalAlpha = 0.12
  x.drawImage(mark, w - 210, -30, 230, 230)
  x.restore()
  x.fillStyle = '#fff'
  rr(x, 30, 33, 84, 84, 24)
  x.fill()
  x.drawImage(mark, 40, 43, 64, 64)
  font(x, 15, 800)
  x.fillStyle = '#fff'
  x.fillText('Sisa ', 138, 52)
  const sw = x.measureText('Sisa ').width
  x.fillStyle = '#93C5FD'
  x.fillText('Untung', 138 + sw, 52)
  font(x, 30, 800)
  x.fillStyle = '#fff'
  x.fillText('Laporan Keuntungan Produk', 138, 92)
  font(x, 14, 500)
  x.fillStyle = '#C9D6EA'
  x.fillText(fit(x, `${owner} · ${meta}`, w - 380), 138, 122)
  return out(c, w, h)
}

/** Ubin watermark untuk latar sheet (diulang oleh Excel). */
export function watermarkTile(mark: HTMLImageElement): Png {
  const { c, x, w, h } = make(760, 520, true)
  x.translate(w / 2, h / 2)
  x.rotate(-0.4)
  x.globalAlpha = 0.07
  x.drawImage(mark, -230, -48, 96, 96)
  font(x, 46, 800)
  x.fillStyle = C.navy
  x.globalAlpha = 0.06
  x.fillText('SISA UNTUNG', -118, 16)
  return out(c, w, h)
}

/** Grafik 1: untung bersih per produk (batang horizontal). */
export function profitChart(list: Row[], mark: HTMLImageElement): Png {
  const rows = [...list].sort((a, b) => b.r.profit - a.r.profit)
  const top = 96
  const rowH = 38
  const H = top + rows.length * rowH + 64
  const { c, x, w, h } = make(CHART_W, H)
  heading(x, 'Untung bersih per produk', 'Per 1 unit terjual, setelah semua potongan marketplace, modal, kemasan, dan iklan')
  legend(
    x,
    [
      { label: 'Untung sehat (≥10%)', fill: hgrad(x, 0, 12, ...STATUS_FILL.profitable) },
      { label: 'Margin tipis (<10%)', fill: hgrad(x, 0, 12, ...STATUS_FILL.low) },
      { label: 'Rugi', fill: hgrad(x, 0, 12, ...STATUS_FILL.loss) },
    ],
    w - 28,
    40,
  )
  const L = 260
  const R = w - 130
  const vals = rows.map((r) => r.r.profit)
  const { lo, hi, t } = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals))
  const X = (v: number) => L + ((v - lo) / (hi - lo)) * (R - L)
  const bottom = top + rows.length * rowH
  // grid
  font(x, 11, 500)
  x.textAlign = 'center'
  for (const v of t) {
    x.strokeStyle = v === 0 ? '#9AA8BC' : C.line
    x.lineWidth = v === 0 ? 1.5 : 1
    x.setLineDash(v === 0 ? [] : [4, 4])
    x.beginPath()
    x.moveTo(X(v), top - 8)
    x.lineTo(X(v), bottom)
    x.stroke()
    x.fillStyle = C.muted
    x.fillText(v === 0 ? 'Rp0' : compactRupiah(v), X(v), bottom + 20)
  }
  x.setLineDash([])
  x.textAlign = 'left'
  rows.forEach((row, i) => {
    const y = top + i * rowH
    const cy = y + rowH / 2
    font(x, 13, 600)
    x.fillStyle = C.ink
    x.fillText(fit(x, row.p.name, L - 50), 28, cy - 1)
    font(x, 10.5, 500)
    x.fillStyle = C.muted
    x.fillText(row.p.platform, 28, cy + 13)
    const v = row.r.profit
    const [a, b] = STATUS_FILL[row.r.status]
    const x0 = X(0)
    const x1 = X(v)
    x.fillStyle = v >= 0 ? hgrad(x, x0, x1, a, b) : hgrad(x, x0, x1, b, a)
    rr(x, Math.min(x0, x1), cy - 11, Math.max(Math.abs(x1 - x0), 3), 22, 7)
    x.fill()
    font(x, 12.5, 700)
    x.fillStyle = v < 0 ? C.bad : C.ink
    x.fillText(`${rupiah(v)}  ·  ${percent(row.r.margin)}`, Math.max(x0, x1) + 10, cy + 4)
  })
  stamp(x, w, h, mark)
  return out(c, w, h)
}

const SEG = [
  { key: 'ops', label: 'Modal & operasional', a: '#142B4D', b: '#2563EB' },
  { key: 'mp', label: 'Potongan marketplace', a: '#F59E0B', b: '#FFD27A' },
  { key: 'disc', label: 'Diskon toko', a: '#E25C7A', b: '#F7A8B8' },
  { key: 'profit', label: 'Untung bersih', a: '#16834A', b: '#4ADE80' },
] as const

/** Grafik 2: ke mana harga jual setiap produk pergi (batang bertumpuk). */
export function revenueCostChart(list: Row[], mark: HTMLImageElement): Png {
  const rows = [...list].sort((a, b) => b.p.price - a.p.price)
  const top = 100
  const rowH = 62
  const H = top + rows.length * rowH + 50
  const { c, x, w, h } = make(CHART_W, H)
  heading(x, 'Pendapatan vs biaya per produk', 'Harga jual dipecah menjadi modal & operasional, potongan marketplace, diskon toko, dan untung bersih')
  legend(
    x,
    SEG.map((s) => ({ label: s.label, fill: hgrad(x, 0, 12, s.a, s.b) })),
    w - 28,
    84,
  )
  const L = 28
  const R = w - 28
  const max = Math.max(...rows.map((r) => Math.max(r.p.price, r.r.operationalTotal + r.r.marketplaceTotal + r.p.discount)), 1)
  const X = (v: number) => L + (v / max) * (R - L)
  rows.forEach((row, i) => {
    const y = top + i * rowH
    font(x, 13, 700)
    x.fillStyle = C.ink
    const right = `Harga ${rupiah(row.p.price)}  ·  Untung ${rupiah(row.r.profit)}`
    font(x, 12, 600)
    const rw = x.measureText(right).width
    font(x, 13, 700)
    x.fillText(fit(x, `${row.p.name} (${row.p.platform})`, R - L - rw - 30), L, y + 14)
    font(x, 12, 600)
    x.fillStyle = row.r.profit < 0 ? C.bad : C.muted
    x.textAlign = 'right'
    x.fillText(right, R, y + 14)
    x.textAlign = 'left'
    const vals = { ops: row.r.operationalTotal, mp: row.r.marketplaceTotal, disc: row.p.discount, profit: Math.max(0, row.r.profit) }
    // jalur latar
    x.fillStyle = '#F1F5FA'
    rr(x, L, y + 24, R - L, 20, 8)
    x.fill()
    x.save()
    rr(x, L, y + 24, X(Object.values(vals).reduce((s, v) => s + v, 0)) - L, 20, 8)
    x.clip()
    let cx = L
    for (const s of SEG) {
      const v = vals[s.key]
      if (v <= 0) continue
      const wpx = X(v) - L
      x.fillStyle = hgrad(x, cx, cx + wpx, s.a, s.b)
      x.fillRect(cx, y + 24, wpx, 20)
      // pemisah tipis antar-segmen
      x.fillStyle = '#fff'
      x.fillRect(cx + wpx - 1, y + 24, 2, 20)
      cx += wpx
    }
    x.restore()
    if (row.r.profit < 0) {
      const px = X(row.p.price)
      x.strokeStyle = C.bad
      x.lineWidth = 2.5
      x.beginPath()
      x.moveTo(px, y + 19)
      x.lineTo(px, y + 49)
      x.stroke()
      font(x, 11, 700)
      x.fillStyle = C.bad
      const note = `Biaya melewati harga jual sebesar ${rupiah(-row.r.profit)}`
      const nw = x.measureText(note).width
      x.fillText(note, Math.min(px + 8, R - nw), y + 58)
    }
  })
  stamp(x, w, h, mark)
  return out(c, w, h)
}

/** Grafik 3: sebaran margin (donat). */
export function marginChart(list: Row[], mark: HTMLImageElement): Png {
  const b = marginBuckets(list)
  const total = list.length
  const { c, x, w, h } = make(CHART_W, 380)
  heading(x, 'Sebaran margin produk', 'Berapa banyak produk di setiap kelompok margin (untung ÷ harga jual)')
  const cx = 220
  const cy = 215
  const ro = 118
  const ri = 74
  const grads: [string, string][] = [
    ['#16834A', '#4ADE80'],
    ['#4FAF7A', '#A7E9C0'],
    ['#D98A00', '#FFD27A'],
    ['#B91C1C', '#F87171'],
  ]
  let ang = -Math.PI / 2
  const gap = total > 1 ? 0.025 : 0
  b.forEach((bk, i) => {
    if (!bk.count) return
    const span = (bk.count / total) * Math.PI * 2
    const g = x.createLinearGradient(cx - ro, cy - ro, cx + ro, cy + ro)
    g.addColorStop(0, grads[i][0])
    g.addColorStop(1, grads[i][1])
    x.fillStyle = g
    x.beginPath()
    x.arc(cx, cy, ro, ang + gap, ang + span - gap)
    x.arc(cx, cy, ri, ang + span - gap, ang + gap, true)
    x.closePath()
    x.fill()
    ang += span
  })
  x.textAlign = 'center'
  font(x, 34, 800)
  x.fillStyle = C.ink
  x.fillText(String(total), cx, cy + 8)
  font(x, 12, 600)
  x.fillStyle = C.muted
  x.fillText('produk', cx, cy + 28)
  x.textAlign = 'left'
  const desc = ['Sangat sehat: ruang untuk promo & iklan', 'Sehat: aman, tapi pantau perubahan tarif', 'Tipis: rawan rugi bila ada voucher/iklan', 'Rugi: setiap penjualan mengurangi uang']
  b.forEach((bk, i) => {
    const y = 120 + i * 62
    const X0 = 420
    x.fillStyle = hgrad(x, X0, X0 + 40, grads[i][0], grads[i][1])
    rr(x, X0, y - 4, 40, 40, 12)
    x.fill()
    font(x, 15, 800)
    x.fillStyle = '#fff'
    x.textAlign = 'center'
    x.fillText(String(bk.count), X0 + 20, y + 21)
    x.textAlign = 'left'
    font(x, 14, 700)
    x.fillStyle = C.ink
    x.fillText(bk.name === 'Rugi' ? 'Rugi (< 0%)' : `Margin ${bk.name}`, X0 + 56, y + 11)
    font(x, 12, 500)
    x.fillStyle = C.muted
    x.fillText(desc[i], X0 + 56, y + 30)
    font(x, 14, 700)
    x.fillStyle = C.ink
    x.textAlign = 'right'
    x.fillText(total ? percent((bk.count / total) * 100) : '0%', w - 40, y + 21)
    x.textAlign = 'left'
  })
  stamp(x, w, h, mark)
  return out(c, w, h)
}

/** Grafik 4: perbandingan marketplace (batang berkelompok). */
export function platformChart(list: Row[], mark: HTMLImageElement): Png {
  const plats = byPlatform(list)
  const { c, x, w, h } = make(CHART_W, 420)
  heading(x, 'Perbandingan marketplace', 'Margin rata-rata vs porsi harga jual yang dipotong marketplace, per platform')
  legend(
    x,
    [
      { label: 'Margin rata-rata', fill: hgrad(x, 0, 12, '#142B4D', '#2563EB') },
      { label: 'Potongan marketplace', fill: hgrad(x, 0, 12, '#F59E0B', '#FFD27A') },
    ],
    w - 28,
    40,
  )
  const top = 100
  const bottom = 340
  const L = 80
  const R = w - 40
  const vals = plats.flatMap((p) => [p.margin, p.feeShare])
  const { lo, hi, t } = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals), 5)
  const Y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top)
  font(x, 11, 500)
  x.textAlign = 'right'
  for (const v of t) {
    x.strokeStyle = v === 0 ? '#9AA8BC' : C.line
    x.lineWidth = v === 0 ? 1.5 : 1
    x.setLineDash(v === 0 ? [] : [4, 4])
    x.beginPath()
    x.moveTo(L, Y(v))
    x.lineTo(R, Y(v))
    x.stroke()
    x.fillStyle = C.muted
    x.fillText(`${Math.round(v)}%`, L - 10, Y(v) + 4)
  }
  x.setLineDash([])
  const gw = (R - L) / Math.max(plats.length, 1)
  const bw = Math.min(56, gw / 3.2)
  plats.forEach((p, i) => {
    const gx = L + i * gw + gw / 2
    const bars: [number, string, string][] = [
      [p.margin, '#2563EB', '#142B4D'],
      [p.feeShare, '#FFD27A', '#F59E0B'],
    ]
    bars.forEach(([v, a, b2], j) => {
      const bx = gx - bw - 4 + j * (bw + 8)
      const y0 = Y(0)
      const y1 = Y(v)
      x.fillStyle = v < 0 ? vgrad(x, y0, y1, '#F87171', '#B91C1C') : vgrad(x, y1, y0, a, b2)
      rr(x, bx, Math.min(y0, y1), bw, Math.max(Math.abs(y1 - y0), 3), 8)
      x.fill()
      font(x, 12, 700)
      x.fillStyle = v < 0 ? C.bad : C.ink
      x.textAlign = 'center'
      x.fillText(percent(v), bx + bw / 2, v < 0 ? y1 + 16 : y1 - 8)
    })
    font(x, 13, 700)
    x.fillStyle = C.ink
    x.fillText(p.platform, gx, bottom + 26)
    font(x, 11.5, 500)
    x.fillStyle = C.muted
    x.fillText(`${p.count} produk · untung ${compactRupiah(p.profit)}`, gx, bottom + 44)
  })
  x.textAlign = 'left'
  stamp(x, w, h, mark)
  return out(c, w, h)
}

export interface MoneyPart {
  label: string
  value: number
  a: string
  b: string
}

export function moneyParts(list: Row[]): MoneyPart[] {
  const sum = (f: (r: Row) => number) => list.reduce((s, r) => s + f(r), 0)
  const profit = summary(list).totalProfit
  return [
    { label: 'Modal produk', value: sum((r) => r.p.cost), a: '#0F1B2D', b: '#142B4D' },
    { label: 'Kemasan', value: sum((r) => r.p.packaging), a: '#2E4A75', b: '#3B5B8C' },
    { label: 'Iklan', value: sum((r) => r.p.ads), a: '#1D4ED8', b: '#3B82F6' },
    { label: 'Biaya admin marketplace', value: sum((r) => r.r.adminFee), a: '#D97706', b: '#F59E0B' },
    { label: 'Biaya program marketplace', value: sum((r) => r.r.programFee), a: '#F59E0B', b: '#FBBF24' },
    { label: 'Biaya tetap per pesanan', value: sum((r) => r.p.fixedFee), a: '#FBBF24', b: '#FDE68A' },
    { label: 'Diskon / voucher toko', value: sum((r) => r.p.discount), a: '#E25C7A', b: '#F7A8B8' },
    { label: profit >= 0 ? 'Untung bersih' : 'Rugi bersih', value: profit, a: profit >= 0 ? '#16834A' : '#B91C1C', b: profit >= 0 ? '#4ADE80' : '#F87171' },
  ]
}

/** Grafik 5: komposisi total harga jual (ke mana uang penjualan pergi). */
export function compositionChart(list: Row[], mark: HTMLImageElement): Png {
  const parts = moneyParts(list)
  const revenue = list.reduce((s, r) => s + r.p.price, 0)
  const H = 190 + parts.length * 34 + 40
  const { c, x, w, h } = make(CHART_W, H)
  heading(x, 'Komposisi total harga jual', `Total harga jual ${rupiah(revenue)} (1 unit tiap produk) dibagi ke setiap jenis biaya dan untung`)
  const L = 28
  const R = w - 28
  const pos = parts.filter((p) => p.value > 0)
  const scale = Math.max(revenue, pos.reduce((s, p) => s + p.value, 0), 1)
  const X = (v: number) => (v / scale) * (R - L)
  x.fillStyle = '#F1F5FA'
  rr(x, L, 92, R - L, 44, 14)
  x.fill()
  x.save()
  rr(x, L, 92, X(pos.reduce((s, p) => s + p.value, 0)), 44, 14)
  x.clip()
  let cx = L
  for (const p of pos) {
    const wpx = X(p.value)
    x.fillStyle = hgrad(x, cx, cx + wpx, p.a, p.b)
    x.fillRect(cx, 92, wpx, 44)
    x.fillStyle = '#fff'
    x.fillRect(cx + wpx - 1, 92, 2, 44)
    if (wpx > 48) {
      font(x, 12, 700)
      x.fillStyle = '#fff'
      x.textAlign = 'center'
      x.fillText(percent((p.value / revenue) * 100), cx + wpx / 2, 119)
      x.textAlign = 'left'
    }
    cx += wpx
  }
  x.restore()
  if (scale > revenue) {
    const px = L + X(revenue)
    x.strokeStyle = C.bad
    x.lineWidth = 2.5
    x.beginPath()
    x.moveTo(px, 84)
    x.lineTo(px, 144)
    x.stroke()
    font(x, 11, 700)
    x.fillStyle = C.bad
    x.fillText('Total harga jual', Math.min(px + 6, R - 90), 158)
  }
  // tabel rincian
  const T = 186
  font(x, 11, 700)
  x.fillStyle = C.muted
  x.fillText('KOMPONEN', L, T)
  x.textAlign = 'right'
  x.fillText('NILAI', R - 170, T)
  x.fillText('PORSI DARI HARGA JUAL', R, T)
  x.textAlign = 'left'
  parts.forEach((p, i) => {
    const y = T + 14 + i * 34
    if (i % 2 === 0) {
      x.fillStyle = '#F7F9FC'
      rr(x, L - 8, y, R - L + 16, 30, 8)
      x.fill()
    }
    x.fillStyle = hgrad(x, L, L + 14, p.a, p.b)
    rr(x, L, y + 9, 14, 14, 4)
    x.fill()
    font(x, 13, 600)
    x.fillStyle = C.ink
    x.fillText(p.label, L + 24, y + 20)
    x.textAlign = 'right'
    font(x, 13, 700)
    x.fillStyle = p.value < 0 ? C.bad : C.ink
    x.fillText(rupiah(p.value), R - 170, y + 20)
    x.fillText(revenue ? percent((p.value / revenue) * 100) : '–', R, y + 20)
    x.textAlign = 'left'
  })
  stamp(x, w, h, mark)
  return out(c, w, h)
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Logo gagal dimuat'))
    img.src = src
  })
}
