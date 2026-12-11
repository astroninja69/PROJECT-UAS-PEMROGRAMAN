// Diagram tanpa JavaScript (CSP melarang skrip): SVG dan CSS dari server.
// Warna sudah diperiksa terbaca untuk buta warna; tiap bagian juga diberi label.
import { esc, rp } from "./ui.js";

export const WARNA = { lunas: "#2a78d6", belum: "#eda100", telat: "#c2332f" };
const BULAN3 = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const ringkas = (n) =>
  n >= 1e6 ? (n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " jt"
  : n >= 1e3 ? Math.round(n / 1e3) + " rb" : String(n);

export function donat({ lunas, belum, telat }) {
  const total = lunas + belum + telat;
  const bagian = [["lunas", "Lunas", lunas], ["belum", "Belum jatuh tempo", belum], ["telat", "Telat", telat]];
  const R = 56, K = 2 * Math.PI * R;
  const celah = bagian.filter((b) => b[2] > 0).length > 1 ? 2 : 0;
  let mulai = 0;
  const busur = total ? bagian.filter((b) => b[2] > 0).map(([k, nama, v]) => {
    const panjang = (v / total) * K;
    const c = `<circle r="${R}" cx="75" cy="75" fill="none" stroke="${WARNA[k]}" stroke-width="22" stroke-dasharray="${Math.max(panjang - celah, 1)} ${K}" stroke-dashoffset="${-mulai}"><title>${nama}: ${rp(v)}</title></circle>`;
    mulai += panjang;
    return c;
  }).join("") : `<circle r="${R}" cx="75" cy="75" fill="none" stroke="#e4e8e6" stroke-width="22"/>`;
  const persen = total ? Math.round((lunas / total) * 100) : 0;
  return `<div class="donat"><svg width="150" height="150" viewBox="0 0 150 150" role="img" aria-label="${persen} persen tagihan sudah lunas">
<g transform="rotate(-90 75 75)">${busur}</g><text x="75" y="76" text-anchor="middle" class="persen">${persen}%</text><text x="75" y="94" text-anchor="middle" class="ket">lunas</text></svg>
<ul class="legenda">${bagian.map(([k, nama, v]) => `<li><i style="background:${WARNA[k]}"></i><span>${nama}</span><b>${rp(v)}</b></li>`).join("")}</ul></div>`;
}

// data: [{ periode: "2026-12", lunas, belum }]
export function batang(data, saring = "") {
  const maks = Math.max(1, ...data.map((d) => d.lunas + d.belum));
  const kolom = data.map((d) => {
    const total = d.lunas + d.belum;
    const nama = `${BULAN3[Number(d.periode.slice(5)) - 1]} ${d.periode.slice(0, 4)}`;
    const seg = (k, v, label) => v ? `<i style="height:${(v / maks) * 100}%;background:${WARNA[k]}" title="${esc(nama)} · ${label} ${rp(v)}"></i>` : "";
    return `<a class="kol" href="/app?periode=${d.periode}${saring}"><span class="nilai">${total ? ringkas(total) : "–"}</span>
<span class="tumpuk">${seg("belum", d.belum, "belum dibayar")}${seg("lunas", d.lunas, "lunas")}</span><span class="bln">${nama.slice(0, 3)}</span></a>`;
  }).join("");
  const tabel = data.map((d) => `<tr><td>${d.periode}</td><td>${rp(d.lunas)}</td><td>${rp(d.belum)}</td></tr>`).join("");
  return `<div class="batang">${kolom}</div>
<ul class="legenda datar"><li><i style="background:${WARNA.lunas}"></i>Lunas</li><li><i style="background:${WARNA.belum}"></i>Belum dibayar</li></ul>
<details class="kecil"><summary>Lihat sebagai tabel</summary><table><tr><th>Bulan</th><th>Lunas</th><th>Belum dibayar</th></tr>${tabel}</table></details>`;
}
