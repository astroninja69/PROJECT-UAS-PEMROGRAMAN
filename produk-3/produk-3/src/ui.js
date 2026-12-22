export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const rp = (n) => (n < 0 ? "-" : "") + "Rp" + Math.abs(Number(n)).toLocaleString("id-ID");

export const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
// "2026-12-22" -> "22 Desember 2026"; kosong bila bukan tanggal.
export const tgl = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || "") ? `${Number(d.slice(8))} ${BULAN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "");
export const hariIni = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

const CSS = `:root{--bg:#f3f6f5;--kartu:#fff;--teks:#13211f;--redup:#566663;--garis:#dfe7e5;--utama:#0f766e;--merah:#b42318;--kuning:#b7791f;--biru:#1d5fbf}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--teks);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
header{background:linear-gradient(120deg,#0b4f4a,#0f766e 60%,#1d8fa0);color:#fff}header div,main{max-width:820px;margin:0 auto;padding:12px 16px}
header div{display:flex;gap:6px;align-items:center;flex-wrap:wrap}header b{font-size:19px;margin-right:auto}
header a{color:#fff;text-decoration:none;padding:6px 12px;border-radius:99px;font-size:15px}header a.aktif{background:rgba(255,255,255,.22);font-weight:700}
a{color:var(--utama)}h1{font-size:24px;margin:8px 0 12px}h2{font-size:17px;margin:0 0 10px}h3{font-size:15px;margin:14px 0 6px}
.kartu{background:var(--kartu);border:1px solid var(--garis);border-radius:16px;padding:16px;margin:12px 0;box-shadow:0 4px 14px rgba(19,33,31,.05)}.sempit{max-width:420px;margin:32px auto}
.pahlawan{background:linear-gradient(135deg,#0b4f4a,#0f766e 55%,#1d8fa0);color:#fff;border-radius:20px;padding:22px;margin:12px 0;box-shadow:0 10px 26px rgba(15,118,110,.25)}
.pahlawan h1{margin:0 0 6px;font-size:28px;line-height:1.25}.pahlawan .tombol{background:#fff;color:#0b4f4a;border-color:#fff;font-weight:700}
label{display:block;font-size:14px;color:var(--redup);margin:8px 0}input,select,textarea{display:block;width:100%;font:inherit;color:var(--teks);padding:10px;margin-top:4px;border:1px solid var(--garis);border-radius:10px;background:#fff}
textarea{min-height:84px}input[type=checkbox]{display:inline-block;width:auto;margin:0 6px 0 0}label.cek{display:flex;align-items:center;color:var(--teks)}
button,.tombol{display:inline-block;font:inherit;font-size:15px;padding:9px 16px;border-radius:99px;border:1px solid var(--utama);background:var(--utama);color:#fff;cursor:pointer;text-decoration:none}
button.garis,.tombol.garis{background:transparent;color:var(--utama)}button.bahaya{border-color:var(--merah);background:var(--merah)}button.kecilbtn{padding:5px 12px;font-size:13px}
form.sebaris{display:inline}.kisi{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.kisi .kartu{margin:0}.ikon{font-size:22px;display:block}
.angka{font-size:20px;font-weight:800;display:block}.angka.hijau{color:#0f766e}.angka.merah{color:var(--merah)}
.dua{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tiga{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.baris{display:flex;gap:12px;justify-content:space-between;align-items:center;flex-wrap:wrap}.aksi{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.kecil{font-size:13px;color:var(--redup)}.catatan{background:#fff4d6;padding:8px 12px;border-radius:10px;font-size:14px}.galat{color:var(--merah)}.sukses{background:#e3f4ee;padding:8px 12px;border-radius:10px;font-size:14px}
.lencana{font-size:12px;font-weight:700;padding:2px 9px;border-radius:99px;display:inline-block}.masuk{background:#dff3ee;color:#0b5a53}.keluar{background:#fde8e6;color:#8f1f17}.tanpa{background:#fdf0cf;color:#6e4a00}
.trx{display:flex;gap:10px;justify-content:space-between;align-items:flex-start;padding:10px 0;border-bottom:1px solid var(--garis)}.trx:last-child{border-bottom:0}.trx b{display:block}
.bar{height:10px;border-radius:99px;background:#e6eeec;overflow:hidden;margin:4px 0}.bar i{display:block;height:100%;background:var(--utama);border-radius:99px}.bar i.lewat{background:var(--merah)}
.posform{display:grid;grid-template-columns:1fr 150px auto auto;gap:8px;align-items:end;margin:6px 0}.posform label{margin:0}
table{width:100%;border-collapse:collapse;margin:6px 0 12px;font-size:14px}td,th{text-align:left;padding:5px 6px;border-bottom:1px solid var(--garis);vertical-align:top}th{background:#f1f6f5}td.n,th.n{text-align:right;white-space:nowrap}
.tt{display:grid;grid-template-columns:1fr 1fr;gap:24px;text-align:center;margin-top:36px}.tt div{padding-top:70px}.tt b{border-top:1px solid #000;display:block;padding-top:4px}
.kertas{background:#fff;border:1px solid var(--garis);border-radius:8px;padding:28px;margin:12px 0}.kertas h1{text-align:center;font-size:20px;margin:0}.kertas .sub{text-align:center;margin:0 0 18px}
.kosong{border:1px dashed #b9c7c4;padding:8px 10px;color:var(--redup);border-radius:8px;font-size:14px}
@media(max-width:600px){.kisi{grid-template-columns:1fr}.tiga{gap:6px}.tiga .kartu{padding:10px;margin:8px 0}.tiga .angka{font-size:14px}.dua{grid-template-columns:1fr}.posform{grid-template-columns:1fr 1fr}.kertas{padding:14px}}
@media print{body{background:#fff}header,.tanpa-cetak{display:none!important}main{max-width:none;padding:0}.kertas{border:0;padding:0;margin:0}.kartu{box-shadow:none}}`;

export function halaman(judul, isi, { status = 200, masuk = false, skrip = "", aktif = "" } = {}) {
  const nonce = skrip ? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("") : "";
  const tautan = (ke, nama) => `<a href="${ke}"${(aktif || judul) === nama ? ' class="aktif"' : ""}>${nama}</a>`;
  const menu = masuk ? tautan("/app", "Kegiatan") + tautan("/akun", "Akun") : `<a href="/masuk">Masuk</a><a href="/daftar">Daftar</a>`;
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)} · KasPanitia</title><link rel="icon" href="/favicon.svg"><style>${CSS}</style></head>
<body><header><div><b>🧾 KasPanitia</b>${menu}</div></header><main>${isi}</main>${skrip ? `<script nonce="${nonce}">${skrip}</script>` : ""}</body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
      "referrer-policy": "same-origin",
      "cache-control": "no-store",
      "content-security-policy": `default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; ${skrip ? `script-src 'nonce-${nonce}'; ` : ""}form-action 'self' https:; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}
