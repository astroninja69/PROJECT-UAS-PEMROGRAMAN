/**
 * Laporan Excel (.xlsx) Sisa Untung: sheet Ringkasan (logo, angka kunci, grafik + penjelasan),
 * Data Produk (rincian lengkap per produk), dan Keterangan (definisi kolom & rumus).
 * Dimuat secara lazy agar exceljs tidak membebani bundle utama.
 */
import ExcelJS from 'exceljs'
import { breakEven, byPlatform, insights, marginBuckets, rows as toRows, summary, type Row } from './analytics'
import { LOW_MARGIN_THRESHOLD } from './calc'
import { percent, rupiah } from './format'
import { banner, compositionChart, loadImage, marginChart, moneyParts, platformChart, profitChart, revenueCostChart, watermarkTile, type Png } from './reportCharts'
import type { HistoryEntry, Product } from './types'

export interface ReportInput {
  products: Product[]
  history: HistoryEntry[]
  owner: string
  /** Keterangan cakupan, mis. "Semua produk" atau "Filter: Shopee". */
  scope?: string
}

const COLS = 12
const IMG_W = 960 // lebar tampilan gambar di sheet (px)
const ROW_PX = 20 // tinggi baris default 15pt = 20px
const RP = '"Rp"#,##0;[Red]-"Rp"#,##0'
const PCT = '0.0%;[Red]-0.0%'
const PCT_FEE = '0.0#%'
const NAVY = 'FF142B4D'
const BRAND = 'FF2563EB'
const INK = 'FF0F1B2D'
const MUTED = 'FF5B6B82'
const STATUS_LABEL = { profitable: 'Untung sehat', low: 'Margin tipis', loss: 'Rugi' } as const
const STATUS_FILL = { profitable: 'FFDCF5E6', low: 'FFFFF1D6', loss: 'FFFDE2E2' } as const
const STATUS_FONT = { profitable: 'FF16834A', low: 'FFB86E00', loss: 'FFDC4545' } as const

const fill = (argb: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } })
const thin = (argb = 'FFE6ECF4'): Partial<ExcelJS.Borders> => ({ bottom: { style: 'thin', color: { argb } } })

/** Perkiraan jumlah baris teks untuk tinggi sel ber-wrap (lebar penuh ≈ 165 karakter). */
function lineCount(text: string, perLine: number) {
  return text.split('\n').reduce((s, l) => s + Math.max(1, Math.ceil(l.length / perLine)), 0)
}

export async function buildReport(input: ReportInput): Promise<Blob> {
  const list = toRows(input.products)
  const s = summary(list)
  const now = new Date()
  const when = now.toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  try {
    await Promise.all([document.fonts.load(`700 16px "Plus Jakarta Sans"`), document.fonts.load(`500 16px "Plus Jakarta Sans"`), document.fonts.load(`800 16px "Plus Jakarta Sans"`)])
  } catch {
    /* pakai font cadangan */
  }
  const mark = await loadImage(`${import.meta.env.BASE_URL}brand/mark.png`)

  const wb = new ExcelJS.Workbook()
  wb.creator = 'Sisa Untung'
  wb.title = 'Laporan Keuntungan Produk'
  wb.company = 'Sisa Untung'
  wb.created = now
  const addPng = (p: Png) => wb.addImage({ base64: p.base64, extension: 'png' })
  const wmId = addPng(watermarkTile(mark))

  /* ───────────── Sheet 1: Ringkasan ───────────── */
  const ws = wb.addWorksheet('Ringkasan', {
    views: [{ showGridLines: false, zoomScale: 100 }],
    pageSetup: { paperSize: 9, orientation: 'portrait', scale: 68, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } },
    headerFooter: { oddFooter: '&L&8Sisa Untung · Laporan Keuntungan Produk&R&8Halaman &P dari &N' },
  })
  ws.columns = Array.from({ length: COLS }, () => ({ width: 11.6 }))
  ws.addBackgroundImage(wmId)
  ws.properties.defaultRowHeight = 15
  let r = 1

  const placeImage = (p: Png) => {
    const height = Math.round((p.height / p.width) * IMG_W)
    const id = addPng(p)
    ws.addImage(id, { tl: { col: 0.15, row: r - 1 + 0.2 }, ext: { width: IMG_W, height } })
    const n = Math.ceil(height / ROW_PX) + 1
    for (let i = 0; i < n; i++) ws.getRow(r + i).height = 15
    r += n
  }

  const merged = (text: string | ExcelJS.CellRichTextValue, opts: { size?: number; bold?: boolean; color?: string; height?: number; fillArgb?: string; italic?: boolean } = {}) => {
    ws.mergeCells(r, 1, r, COLS)
    const cell = ws.getCell(r, 1)
    cell.value = text
    cell.alignment = { wrapText: true, vertical: 'top' }
    cell.font = { name: 'Calibri', size: opts.size ?? 10.5, bold: opts.bold, italic: opts.italic, color: { argb: opts.color ?? INK } }
    if (opts.fillArgb) cell.fill = fill(opts.fillArgb)
    const plain = typeof text === 'string' ? text : text.richText.map((t) => t.text).join('')
    ws.getRow(r).height = opts.height ?? Math.max(15, lineCount(plain, 185) * 14.5 + 3)
    r++
  }

  const section = (title: string, sub?: string, pageBreak = false) => {
    // Setiap grafik mulai di halaman cetak baru agar gambar tidak terpotong.
    if (pageBreak) ws.getRow(r - 1).addPageBreak()
    else r++
    ws.mergeCells(r, 1, r, COLS)
    const c = ws.getCell(r, 1)
    c.value = title
    c.font = { name: 'Calibri', size: 15, bold: true, color: { argb: NAVY } }
    c.border = { bottom: { style: 'medium', color: { argb: BRAND } } }
    c.alignment = { vertical: 'bottom' }
    ws.getRow(r).height = 26
    r++
    if (sub) merged(sub, { color: MUTED, italic: true })
    r++
  }

  /** Paragraf berlabel tebal: "Label: isi". */
  const para = (label: string, text: string) => {
    merged({ richText: [{ text: `${label}  `, font: { bold: true, size: 10.5, color: { argb: NAVY }, name: 'Calibri' } }, { text, font: { size: 10.5, color: { argb: INK }, name: 'Calibri' } }] })
  }

  const bullets = (items: string[]) => {
    for (const t of items) merged(`•  ${t}`)
  }

  // Header
  placeImage(banner(mark, input.owner, `${input.scope ?? 'Semua produk'} · ${s.n} produk · dibuat ${when}`))

  // Ringkasan angka
  section('Ringkasan angka', 'Semua angka dihitung per 1 unit terjual untuk setiap produk, memakai tarif marketplace yang tersimpan saat laporan dibuat.')
  const sum = (f: (x: Row) => number) => list.reduce((a, x) => a + f(x), 0)
  const revenue = sum((x) => x.p.price)
  const kpis: [string, number | string, string | null, string][] = [
    ['Jumlah produk', s.n, '0', `${s.profitable.length} untung sehat, ${s.low.length} margin tipis, ${s.loss.length} rugi.`],
    ['Total harga jual', revenue, RP, 'Jumlah harga jual bila setiap produk terjual satu unit (sebelum diskon).'],
    ['Total diskon / voucher toko', sum((x) => x.p.discount), RP, 'Potongan harga yang kamu tanggung sendiri.'],
    ['Total potongan marketplace', sum((x) => x.r.marketplaceTotal), RP, 'Biaya admin + biaya program + biaya tetap per pesanan yang dipotong platform.'],
    ['Total dana diterima', sum((x) => x.r.received), RP, 'Uang yang masuk ke saldo penjual setelah diskon dan potongan marketplace.'],
    ['Total modal & operasional', sum((x) => x.r.operationalTotal), RP, 'Modal produk + kemasan + iklan per unit.'],
    ['Total untung bersih', s.totalProfit, RP, 'Dana diterima dikurangi modal & operasional. Inilah uang yang benar-benar tersisa.'],
    ['Rata-rata margin', s.avgMargin / 100, PCT, `Rata-rata (untung bersih ÷ harga jual). Ambang sehat ${LOW_MARGIN_THRESHOLD}%; ${s.avgMargin >= LOW_MARGIN_THRESHOLD ? 'rata-rata tokomu sudah di atasnya.' : 'rata-rata tokomu masih di bawahnya.'}`],
    ['Rata-rata potongan marketplace', s.feeShare / 100, PCT, 'Rata-rata porsi harga jual yang diambil marketplace untuk setiap produk.'],
    ['Produk paling untung', s.best ? `${s.best.p.name} (${rupiah(s.best.r.profit)})` : '–', null, s.best ? `Margin ${percent(s.best.r.margin)} di ${s.best.p.platform}.` : ''],
    ['Produk paling lemah', s.worst ? `${s.worst.p.name} (${rupiah(s.worst.r.profit)})` : '–', null, s.worst ? `Margin ${percent(s.worst.r.margin)} di ${s.worst.p.platform}.` : ''],
  ]
  // header tabel KPI
  const kHead = ws.getRow(r)
  ws.mergeCells(r, 1, r, 3)
  ws.mergeCells(r, 4, r, 6)
  ws.mergeCells(r, 7, r, COLS)
  ;[
    [1, 'Indikator'],
    [4, 'Nilai'],
    [7, 'Penjelasan'],
  ].forEach(([c, t]) => {
    const cell = ws.getCell(r, c as number)
    cell.value = t as string
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10.5 }
    cell.fill = fill(NAVY)
    cell.alignment = { vertical: 'middle', indent: 1 }
  })
  kHead.height = 22
  r++
  kpis.forEach(([label, value, fmt, note], i) => {
    ws.mergeCells(r, 1, r, 3)
    ws.mergeCells(r, 4, r, 6)
    ws.mergeCells(r, 7, r, COLS)
    const a = ws.getCell(r, 1)
    const b = ws.getCell(r, 4)
    const c = ws.getCell(r, 7)
    a.value = label
    b.value = value
    c.value = note
    if (fmt) b.numFmt = fmt
    a.font = { bold: true, color: { argb: INK }, size: 10.5 }
    b.font = { bold: true, size: 11, color: { argb: typeof value === 'number' && value < 0 ? 'FFDC4545' : label === 'Total untung bersih' ? 'FF16834A' : INK } }
    c.font = { color: { argb: MUTED }, size: 10 }
    for (const cell of [a, b, c]) {
      cell.alignment = { vertical: 'middle', wrapText: true, indent: 1 }
      cell.border = thin()
      if (i % 2 === 0) cell.fill = fill('FFF4F7FB')
    }
    b.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 }
    ws.getRow(r).height = Math.max(20, lineCount(String(note), 95) * 14 + 6, typeof value === 'string' ? lineCount(value, 30) * 14 + 6 : 0)
    r++
  })

  // Temuan & rekomendasi
  section('Temuan penting & rekomendasi', 'Disusun otomatis dari data produkmu.')
  bullets(insights(list, input.history).map((i) => i.text))
  const fixes = [...s.loss, ...s.low].map((x) => {
    const be = breakEven(x.p)
    const parts = [`${x.p.name}: untung ${rupiah(x.r.profit)} (${percent(x.r.margin)}).`]
    if (x.r.status === 'loss' && be) parts.push(`Naikkan harga minimal ke ${rupiah(be)} agar impas (+${rupiah(be - x.p.price)}).`)
    if (x.r.minPrice != null && x.p.target > 0) parts.push(`Untuk target untung ${rupiah(x.p.target)} per unit, harga jual minimum ${rupiah(x.r.minPrice)}.`)
    else if (x.r.status === 'low') parts.push('Kurangi diskon atau biaya iklan per unit, atau naikkan harga beberapa persen.')
    return parts.join(' ')
  })
  if (fixes.length) {
    r++
    merged('Produk yang perlu tindakan', { bold: true, color: NAVY, size: 11.5 })
    bullets(fixes)
  } else {
    r++
    merged('Semua produk sudah memiliki margin sehat. Pantau kembali setiap kali marketplace mengubah tarif.', { color: 'FF16834A', bold: true })
  }

  // Grafik
  const sortedByProfit = [...list].sort((a, b) => b.r.profit - a.r.profit)
  const plats = byPlatform(list)
  const buckets = marginBuckets(list)
  const parts = moneyParts(list)
  const biggestCost = [...parts.slice(0, 7)].sort((a, b) => b.value - a.value)[0]
  const mpShare = revenue ? (sum((x) => x.r.marketplaceTotal) / revenue) * 100 : 0
  const worstGap = [...list].sort((a, b) => b.r.marketplaceTotal / b.p.price - a.r.marketplaceTotal / a.p.price)[0]

  section('Grafik 1 · Untung bersih per produk', undefined, true)
  placeImage(profitChart(list, mark))
  para('Yang ditampilkan:', 'Setiap batang adalah untung bersih satu produk untuk 1 unit terjual, yaitu harga jual dikurangi diskon toko, potongan marketplace (admin, program, biaya tetap), modal, kemasan, dan iklan. Angka di ujung batang menunjukkan untung dalam rupiah dan margin terhadap harga jual.')
  para('Cara membaca:', `Batang ke kanan berarti untung, batang ke kiri garis nol berarti rugi. Warna hijau = margin ≥ ${LOW_MARGIN_THRESHOLD}% (sehat), kuning = margin di bawah ${LOW_MARGIN_THRESHOLD}% (tipis, rawan rugi bila ada voucher atau iklan tambahan), merah = rugi. Produk diurutkan dari yang paling untung.`)
  para(
    'Temuan:',
    [
      s.best && `${s.best.p.name} memberi untung terbesar, ${rupiah(s.best.r.profit)} per unit (margin ${percent(s.best.r.margin)}).`,
      s.worst && s.worst !== s.best && `${s.worst.p.name} paling lemah dengan ${rupiah(s.worst.r.profit)} per unit.`,
      s.loss.length ? `${s.loss.length} produk rugi: ${s.loss.map((x) => x.p.name).join(', ')}. Setiap penjualan produk ini mengurangi uangmu.` : 'Tidak ada produk yang rugi.',
      sortedByProfit.length > 2 && `Tiga produk teratas menyumbang ${rupiah(sortedByProfit.slice(0, 3).reduce((a, x) => a + x.r.profit, 0))} dari total untung ${rupiah(s.totalProfit)}.`,
    ]
      .filter(Boolean)
      .join(' '),
  )

  section('Grafik 2 · Pendapatan vs biaya per produk', undefined, true)
  placeImage(revenueCostChart(list, mark))
  para('Yang ditampilkan:', 'Panjang setiap batang adalah harga jual produk. Batang dipecah menjadi empat bagian: modal & operasional (biru tua), potongan marketplace (kuning), diskon toko (merah muda), dan sisanya untung bersih (hijau).')
  para('Cara membaca:', 'Semakin panjang bagian hijau, semakin besar porsi harga jual yang menjadi untung. Bila biaya lebih besar dari harga jual, batang melewati garis merah (harga jual) dan selisihnya adalah kerugian per unit. Semua batang memakai skala yang sama sehingga produk mahal dan murah bisa dibandingkan langsung.')
  para(
    'Temuan:',
    [
      `Rata-rata, marketplace mengambil ${percent(s.feeShare)} dari harga jual setiap produk.`,
      worstGap && `Porsi potongan marketplace terbesar ada di ${worstGap.p.name} (${percent((worstGap.r.marketplaceTotal / worstGap.p.price) * 100)} dari harga jualnya).`,
      s.loss.length ? `Pada ${s.loss.map((x) => `${x.p.name} (biaya melewati harga ${rupiah(-x.r.profit)})`).join(', ')}, harga jual tidak cukup menutup biaya.` : 'Semua produk masih memiliki sisa untung setelah biaya.',
    ]
      .filter(Boolean)
      .join(' '),
  )

  section('Grafik 3 · Sebaran margin produk', undefined, true)
  placeImage(marginChart(list, mark))
  para('Yang ditampilkan:', 'Donat membagi seluruh produk ke dalam empat kelompok margin (untung bersih ÷ harga jual). Angka di tengah adalah jumlah produk; daftar di kanan menunjukkan jumlah dan persentase produk di setiap kelompok.')
  para('Cara membaca:', `Margin ≥ 15% memberi ruang untuk promo dan iklan. Margin 10–15% masih sehat. Margin 0–${LOW_MARGIN_THRESHOLD}% tipis: kenaikan tarif marketplace atau voucher kecil saja bisa membuatnya rugi. Kelompok rugi perlu segera diperbaiki harganya.`)
  para('Temuan:', buckets.map((b) => `${b.name === 'Rugi' ? 'Rugi' : `Margin ${b.name}`}: ${b.count} produk`).join('; ') + `. ${s.profitable.length} dari ${s.n} produk (${percent(s.n ? (s.profitable.length / s.n) * 100 : 0)}) berada di zona sehat.`)

  section('Grafik 4 · Perbandingan marketplace', undefined, true)
  placeImage(platformChart(list, mark))
  para('Yang ditampilkan:', 'Untuk setiap marketplace, batang biru adalah margin rata-rata produkmu di platform itu dan batang kuning adalah rata-rata porsi harga jual yang dipotong marketplace. Di bawah nama platform tertera jumlah produk dan total untung per unit.')
  para('Cara membaca:', 'Platform yang baik untuk tokomu memiliki batang biru tinggi dan batang kuning rendah. Bila batang kuning lebih tinggi dari batang biru, marketplace mengambil lebih banyak uang dari harga jual daripada yang kamu simpan sebagai untung.')
  if (plats.length) {
    const top = [...plats].sort((a, b) => b.margin - a.margin)[0]
    const fee = [...plats].sort((a, b) => b.feeShare - a.feeShare)[0]
    para(
      'Temuan:',
      plats.length > 1
        ? `${top.platform} memberi margin rata-rata tertinggi (${percent(top.margin)} dari ${top.count} produk). Potongan tertinggi ada di ${fee.platform}, rata-rata ${percent(fee.feeShare)} dari harga jual. ` +
            plats.map((p) => `${p.platform}: margin ${percent(p.margin)}, potongan ${percent(p.feeShare)}, untung ${rupiah(p.profit)}`).join('; ') +
            '.'
        : `Semua produk dijual di ${top.platform}: margin rata-rata ${percent(top.margin)}, potongan rata-rata ${percent(top.feeShare)}.`,
    )
  }

  section('Grafik 5 · Komposisi total harga jual', undefined, true)
  placeImage(compositionChart(list, mark))
  para('Yang ditampilkan:', `Batang paling atas adalah total harga jual semua produk (${rupiah(revenue)}, 1 unit tiap produk), dipecah menurut ke mana uang itu pergi. Tabel di bawahnya merinci nilai rupiah dan porsinya terhadap total harga jual.`)
  para('Cara membaca:', 'Bagian biru adalah biaya dari sisimu sendiri (modal, kemasan, iklan), kuning adalah potongan marketplace, merah muda adalah diskon toko, dan hijau adalah untung yang tersisa. Komponen dengan porsi terbesar adalah tempat paling efektif untuk menghemat.')
  para(
    'Temuan:',
    `Komponen terbesar adalah ${biggestCost.label.toLowerCase()} (${rupiah(biggestCost.value)}, ${percent(revenue ? (biggestCost.value / revenue) * 100 : 0)} dari harga jual). Marketplace mengambil total ${rupiah(sum((x) => x.r.marketplaceTotal))} (${percent(mpShare)}). ` +
      (s.totalProfit >= 0 ? `Yang tersisa sebagai untung bersih ${rupiah(s.totalProfit)} (${percent(revenue ? (s.totalProfit / revenue) * 100 : 0)}).` : `Secara total biaya melebihi harga jual sehingga terjadi rugi ${rupiah(-s.totalProfit)}.`),
  )

  r++
  merged('Rincian lengkap setiap produk ada di sheet "Data Produk". Definisi setiap kolom dan rumusnya ada di sheet "Keterangan".', { color: MUTED, italic: true })
  merged(`Dibuat dengan Sisa Untung · sisa-untung.pages.dev · ${when}`, { color: MUTED, size: 9 })

  /* ───────────── Sheet 2: Data Produk ───────────── */
  const ds = wb.addWorksheet('Data Produk', { views: [{ state: 'frozen', xSplit: 2, ySplit: 4, showGridLines: false }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } })
  ds.addBackgroundImage(wmId)
  const cols: { h: string; w: number; fmt?: string; v: (x: Row, i: number) => ExcelJS.CellValue; sum?: boolean; avg?: boolean }[] = [
    { h: 'No', w: 5, v: (_, i) => i + 1 },
    { h: 'Nama Produk', w: 30, v: (x) => x.p.name },
    { h: 'Marketplace', w: 13, v: (x) => x.p.platform },
    { h: 'Status', w: 14, v: (x) => STATUS_LABEL[x.r.status] },
    { h: 'Harga Jual', w: 13, fmt: RP, v: (x) => x.p.price, sum: true },
    { h: 'Diskon Toko', w: 12, fmt: RP, v: (x) => x.p.discount, sum: true },
    { h: 'Harga Setelah Diskon', w: 14, fmt: RP, v: (x) => Math.round(x.r.priceAfterDiscount), sum: true },
    { h: 'Admin %', w: 9, fmt: PCT_FEE, v: (x) => x.p.adminPct / 100 },
    { h: 'Biaya Admin', w: 12, fmt: RP, v: (x) => Math.round(x.r.adminFee), sum: true },
    { h: 'Program %', w: 10, fmt: PCT_FEE, v: (x) => x.p.programPct / 100 },
    { h: 'Biaya Program', w: 12, fmt: RP, v: (x) => Math.round(x.r.programFee), sum: true },
    { h: 'Biaya Tetap / Pesanan', w: 13, fmt: RP, v: (x) => x.p.fixedFee, sum: true },
    { h: 'Total Potongan Marketplace', w: 15, fmt: RP, v: (x) => Math.round(x.r.marketplaceTotal), sum: true },
    { h: 'Dana Diterima', w: 13, fmt: RP, v: (x) => Math.round(x.r.received), sum: true },
    { h: 'Modal', w: 12, fmt: RP, v: (x) => x.p.cost, sum: true },
    { h: 'Kemasan', w: 11, fmt: RP, v: (x) => x.p.packaging, sum: true },
    { h: 'Iklan', w: 11, fmt: RP, v: (x) => x.p.ads, sum: true },
    { h: 'Total Modal & Operasional', w: 15, fmt: RP, v: (x) => Math.round(x.r.operationalTotal), sum: true },
    { h: 'Untung Bersih', w: 13, fmt: RP, v: (x) => Math.round(x.r.profit), sum: true },
    { h: 'Margin', w: 9, fmt: PCT, v: (x) => x.r.margin / 100, avg: true },
    { h: 'Porsi Potongan Marketplace', w: 14, fmt: PCT, v: (x) => x.r.marketplaceTotal / x.p.price, avg: true },
    { h: 'Harga Impas', w: 12, fmt: RP, v: (x) => breakEven(x.p) ?? '–' },
    { h: 'Target Untung', w: 12, fmt: RP, v: (x) => x.p.target, sum: true },
    { h: 'Harga Minimum (Target)', w: 14, fmt: RP, v: (x) => x.r.minPrice ?? '–' },
    { h: 'Selisih ke Harga Minimum', w: 14, fmt: '"+Rp"#,##0;"-Rp"#,##0;"Rp0"', v: (x) => (x.r.minPrice != null ? x.r.minPrice - x.p.price : '–') },
    { h: 'Terakhir Diperbarui', w: 16, fmt: 'd mmm yyyy hh:mm', v: (x) => new Date(x.p.updatedAt) },
  ]
  ds.columns = cols.map((c) => ({ width: c.w }))
  ds.mergeCells(1, 1, 1, 8)
  ds.getCell(1, 1).value = 'Data Produk · Sisa Untung'
  ds.getCell(1, 1).font = { size: 16, bold: true, color: { argb: NAVY } }
  ds.getRow(1).height = 26
  ds.mergeCells(2, 1, 2, 12)
  ds.getCell(2, 1).value = `${input.owner} · ${input.scope ?? 'Semua produk'} · ${s.n} produk · per 1 unit terjual · dibuat ${when}`
  ds.getCell(2, 1).font = { size: 10, color: { argb: MUTED } }
  const headRow = ds.getRow(4)
  cols.forEach((c, i) => {
    const cell = headRow.getCell(i + 1)
    cell.value = c.h
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
    cell.fill = fill(NAVY)
    cell.alignment = { vertical: 'middle', horizontal: i < 4 ? 'left' : 'center', wrapText: true }
    cell.border = { right: { style: 'thin', color: { argb: 'FF2B4470' } } }
  })
  headRow.height = 34
  const sorted = [...list].sort((a, b) => a.p.platform.localeCompare(b.p.platform) || b.r.profit - a.r.profit)
  sorted.forEach((x, i) => {
    const row = ds.getRow(5 + i)
    cols.forEach((c, j) => {
      const cell = row.getCell(j + 1)
      cell.value = c.v(x, i)
      if (c.fmt && typeof cell.value !== 'string') cell.numFmt = c.fmt
      cell.border = thin()
      cell.alignment = { vertical: 'middle', horizontal: typeof cell.value === 'string' && j >= 4 ? 'center' : undefined }
      if (i % 2 === 1) cell.fill = fill('FFF7F9FC')
    })
    const st = row.getCell(4)
    st.fill = fill(STATUS_FILL[x.r.status])
    st.font = { bold: true, color: { argb: STATUS_FONT[x.r.status] } }
    row.getCell(2).font = { bold: true, color: { argb: INK } }
    const profitCell = row.getCell(cols.findIndex((c) => c.h === 'Untung Bersih') + 1)
    profitCell.font = { bold: true, color: { argb: x.r.profit < 0 ? 'FFDC4545' : 'FF16834A' } }
    row.height = 20
  })
  const first = 5
  const last = 4 + sorted.length
  const totalRow = ds.getRow(last + 1)
  totalRow.getCell(2).value = 'TOTAL / RATA-RATA'
  cols.forEach((c, j) => {
    const cell = totalRow.getCell(j + 1)
    const L = ds.getColumn(j + 1).letter
    if (c.sum) cell.value = { formula: `SUM(${L}${first}:${L}${last})`, result: sorted.reduce((a, x, i) => a + (Number(c.v(x, i)) || 0), 0) }
    if (c.avg) cell.value = { formula: `AVERAGE(${L}${first}:${L}${last})`, result: sorted.length ? sorted.reduce((a, x, i) => a + (Number(c.v(x, i)) || 0), 0) / sorted.length : 0 }
    if (c.fmt && (c.sum || c.avg)) cell.numFmt = c.fmt
    cell.font = { bold: true, color: { argb: INK } }
    cell.fill = fill('FFDCEBFF')
    cell.border = { top: { style: 'medium', color: { argb: BRAND } } }
  })
  totalRow.height = 22
  ds.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: cols.length } }

  /* ───────────── Sheet 3: Keterangan ───────────── */
  const ks = wb.addWorksheet('Keterangan', { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } })
  ks.addBackgroundImage(wmId)
  ks.columns = [{ width: 30 }, { width: 62 }, { width: 46 }]
  ks.mergeCells(1, 1, 1, 3)
  ks.getCell(1, 1).value = 'Keterangan kolom & rumus'
  ks.getCell(1, 1).font = { size: 16, bold: true, color: { argb: NAVY } }
  ks.getRow(1).height = 26
  const defs: [string, string, string][] = [
    ['Harga Jual', 'Harga produk yang tampil di marketplace.', 'Diisi pengguna'],
    ['Diskon Toko', 'Diskon atau voucher yang ditanggung toko per unit.', 'Diisi pengguna'],
    ['Harga Setelah Diskon', 'Dasar perhitungan persentase potongan marketplace.', 'Harga Jual − Diskon Toko'],
    ['Admin % / Biaya Admin', 'Biaya administrasi platform dalam persen dan rupiah.', 'Harga Setelah Diskon × Admin %'],
    ['Program % / Biaya Program', 'Biaya program (gratis ongkir, cashback, dll.).', 'Harga Setelah Diskon × Program %'],
    ['Biaya Tetap / Pesanan', 'Biaya rupiah tetap per pesanan (mis. biaya proses).', 'Diisi pengguna / tarif marketplace'],
    ['Total Potongan Marketplace', 'Semua yang dipotong platform.', 'Biaya Admin + Biaya Program + Biaya Tetap'],
    ['Dana Diterima', 'Uang yang masuk ke saldo penjual.', 'Harga Setelah Diskon − Total Potongan Marketplace'],
    ['Total Modal & Operasional', 'Biaya dari sisi toko per unit.', 'Modal + Kemasan + Iklan'],
    ['Untung Bersih', 'Uang yang benar-benar tersisa per unit terjual.', 'Dana Diterima − Total Modal & Operasional'],
    ['Margin', 'Porsi harga jual yang menjadi untung.', 'Untung Bersih ÷ Harga Jual'],
    ['Porsi Potongan Marketplace', 'Porsi harga jual yang diambil platform.', 'Total Potongan Marketplace ÷ Harga Jual'],
    ['Harga Impas', 'Harga jual terendah agar tidak rugi (untung = 0).', 'Diskon + (Modal + Kemasan + Iklan + Biaya Tetap) ÷ (1 − Admin % − Program %)'],
    ['Harga Minimum (Target)', 'Harga jual terendah agar untung ≥ target.', 'Diskon + (Modal + Kemasan + Iklan + Biaya Tetap + Target) ÷ (1 − Admin % − Program %)'],
    ['Selisih ke Harga Minimum', 'Positif: harga perlu dinaikkan sebesar ini untuk mencapai target. Negatif: target sudah tercapai.', 'Harga Minimum − Harga Jual'],
    ['Status: Untung sehat', `Untung bersih ≥ 0 dan margin ≥ ${LOW_MARGIN_THRESHOLD}%.`, ''],
    ['Status: Margin tipis', `Untung bersih ≥ 0 tetapi margin di bawah ${LOW_MARGIN_THRESHOLD}%.`, ''],
    ['Status: Rugi', 'Untung bersih di bawah nol.', ''],
  ]
  const kh = ks.getRow(3)
  ;['Kolom', 'Arti', 'Rumus'].forEach((t, i) => {
    const c = kh.getCell(i + 1)
    c.value = t
    c.font = { bold: true, color: { argb: 'FFFFFFFF' } }
    c.fill = fill(NAVY)
    c.alignment = { vertical: 'middle', indent: 1 }
  })
  kh.height = 22
  defs.forEach((d, i) => {
    const row = ks.getRow(4 + i)
    d.forEach((t, j) => {
      const c = row.getCell(j + 1)
      c.value = t
      c.alignment = { wrapText: true, vertical: 'middle', indent: 1 }
      c.font = { bold: j === 0, color: { argb: j === 2 ? BRAND : INK }, size: 10.5 }
      c.border = thin()
      if (i % 2 === 0) c.fill = fill('FFF4F7FB')
    })
    row.height = Math.max(20, Math.max(lineCount(d[1], 72), lineCount(d[2], 54)) * 14 + 6)
  })
  const note = ks.getRow(5 + defs.length)
  ks.mergeCells(5 + defs.length, 1, 5 + defs.length, 3)
  note.getCell(1).value = 'Semua angka rupiah dibulatkan ke rupiah penuh. Perhitungan memakai tarif marketplace yang tersimpan di akunmu saat laporan dibuat.'
  note.getCell(1).font = { italic: true, color: { argb: MUTED }, size: 10 }
  note.getCell(1).alignment = { wrapText: true }
  note.height = 30

  const buf = await wb.xlsx.writeBuffer()
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}
