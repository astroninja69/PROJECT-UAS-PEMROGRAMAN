// Uji rumus Sisa Untung: node produk-2/uji.mjs
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const kode = html.match(/function hitung\(x\) \{[\s\S]*?\n  \}/)[0];
const hitung = new Function(kode + "; return hitung;")();

const dasar = { harga: 50000, modal: 30000, diskon: 0, admin: 10, layanan: 5.5, proses: 1250, kemasan: 1000, iklan: 0, target: 5000 };

// 1. Potongan 10% + 5,5% dari Rp50.000 ditambah Rp1.250 = Rp9.000; dana diterima Rp41.000
let h = hitung(dasar);
assert.equal(Math.round(h.potongan), 9000);
assert.equal(Math.round(h.diterima), 41000);
assert.equal(Math.round(h.untung), 41000 - 31000);

// 2. Harga minimum benar-benar menghasilkan untung sebesar target
const hMin = hitung({ ...dasar, harga: h.min });
assert.ok(Math.abs(hMin.untung - dasar.target) < 0.01);

// 3. Diskon toko mengurangi dasar potongan persen
h = hitung({ ...dasar, diskon: 5000 });
assert.equal(Math.round(h.netto), 45000);
assert.equal(Math.round(h.potongan), Math.round(45000 * 0.155 + 1250));

// 4. Produk rugi terdeteksi
h = hitung({ ...dasar, modal: 45000 });
assert.ok(h.untung < 0);

// 5. Potongan 100% tidak menghasilkan harga minimum
assert.ok(Number.isNaN(hitung({ ...dasar, admin: 100, layanan: 0 }).min));

console.log("5 uji lolos");
