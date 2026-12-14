// Diagram tanpa JavaScript (CSP melarang skrip): SVG dan CSS dari server.
// Urutan dan warna sudah diperiksa terbaca untuk buta warna; tiap bagian juga berlabel.
import { esc, rp } from "./ui.js";

export const WARNA = { bersih: "#257de0", potongan: "#f2a600", operasional: "#ee7fac", cadangan: "#008a17", rugi: "#c2332f" };

export const ringkas = (n) => {
  const m = Math.abs(n), t = n < 0 ? "-" : "";
  return t + (m >= 1e6 ? (m / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt" : m >= 1e3 ? Math.round(m / 1e3) + " rb" : String(m));
};

// bagian: [{ k, nama, v }]; tengah: teks besar dan kecil di lubang donat.
export function donat(bagian, besar, kecil) {
  const total = bagian.reduce((a, b) => a + b.v, 0);
  const R = 56, K = 2 * Math.PI * R;
  const ada = bagian.filter((b) => b.v > 0);
  const celah = ada.length > 1 ? 2 : 0;
  let mulai = 0;
  const busur = total ? ada.map((b) => {
    const panjang = (b.v / total) * K;
    const c = `<circle r="${R}" cx="75" cy="75" fill="none" stroke="${WARNA[b.k]}" stroke-width="22" stroke-dasharray="${Math.max(panjang - celah, 1)} ${K}" stroke-dashoffset="${-mulai}"><title>${esc(b.nama)}: ${rp(b.v)}</title></circle>`;
    mulai += panjang;
    return c;
  }).join("") : `<circle r="${R}" cx="75" cy="75" fill="none" stroke="#e4e8e6" stroke-width="22"/>`;
  return `<div class="donat"><svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="${esc(besar)} ${esc(kecil)}">
<g transform="rotate(-90 75 75)">${busur}</g><text x="75" y="76" text-anchor="middle" class="persen">${esc(besar)}</text><text x="75" y="94" text-anchor="middle" class="ket">${esc(kecil)}</text></svg>
<ul class="legenda">${bagian.map((b) => `<li><i style="background:${WARNA[b.k]}"></i><span>${esc(b.nama)}</span><b>${rp(b.v)}</b></li>`).join("")}</ul></div>`;
}

// item: [{ label, nilai, judul, href? }]; nilai negatif digambar merah.
export function batang(item, tinggi = 150) {
  const maks = Math.max(1, ...item.map((d) => Math.abs(d.nilai)));
  const kolom = item.map((d) => {
    const isi = d.nilai ? `<i style="height:${(Math.abs(d.nilai) / maks) * 100}%;background:${d.nilai < 0 ? WARNA.rugi : WARNA.bersih}" title="${esc(d.judul)}"></i>` : "";
    const dalam = `<span class="nilai">${d.nilai ? ringkas(d.nilai) : ""}</span><span class="tumpuk">${isi}</span><span class="bln">${esc(d.label)}</span>`;
    return d.href ? `<a class="kol" href="${d.href}">${dalam}</a>` : `<div class="kol">${dalam}</div>`;
  }).join("");
  const tabel = item.map((d) => `<tr><td>${esc(d.label)}</td><td>${rp(d.nilai)}</td></tr>`).join("");
  return `<div class="batang${item.length > 14 ? " padat" : ""}" style="height:${tinggi}px">${kolom}</div>
<details class="kecil"><summary>Lihat sebagai tabel</summary><table><tr><th>Periode</th><th>Bersih</th></tr>${tabel}</table></details>`;
}
