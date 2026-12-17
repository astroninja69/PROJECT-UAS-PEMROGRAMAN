export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");

const CSS = `:root{--bg:#f2f5f9;--kartu:#fff;--teks:#142033;--redup:#5b677a;--garis:#e2e7ef;--utama:#0f7a52;--merah:#c2332f}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--teks);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
header{background:linear-gradient(120deg,#0a3d2e,#0f7a52 60%,#12a37a);color:#fff}header div,main{max-width:760px;margin:0 auto;padding:12px 16px}
header div{display:flex;gap:6px;align-items:center;flex-wrap:wrap}header b{font-size:19px;margin-right:auto}
header a{color:#fff;text-decoration:none;padding:6px 10px;border-radius:99px;font-size:15px}header a.aktif{background:rgba(255,255,255,.22);font-weight:700}
a{color:var(--utama)}h1{font-size:24px;margin:8px 0 12px}h2{font-size:17px;margin:0 0 10px}
.kartu{background:var(--kartu);border:1px solid var(--garis);border-radius:16px;padding:16px;margin:12px 0;box-shadow:0 4px 14px rgba(20,32,51,.05)}.sempit{max-width:420px;margin:32px auto}
.pahlawan{background:linear-gradient(135deg,#0a3d2e,#0f7a52 55%,#12a37a);color:#fff;border-radius:20px;padding:20px;margin:12px 0;box-shadow:0 10px 26px rgba(15,122,82,.28)}
.pahlawan h1{margin:0 0 6px;font-size:28px;line-height:1.25}.pahlawan .besar{font-size:32px;font-weight:800;display:block;line-height:1.2}.pahlawan .tombol{background:#fff;color:#0a3d2e;border-color:#fff;font-weight:700}
.maju{height:10px;border-radius:99px;background:rgba(255,255,255,.28);margin:12px 0 6px;overflow:hidden}.maju i{display:block;height:100%;background:#fff;border-radius:99px}
label{display:block;font-size:14px;color:var(--redup);margin:8px 0}input{display:block;width:100%;font:inherit;color:var(--teks);padding:10px;margin-top:4px;border:1px solid var(--garis);border-radius:10px}
button,.tombol{display:inline-block;font:inherit;font-size:15px;padding:9px 16px;border-radius:99px;border:1px solid var(--utama);background:var(--utama);color:#fff;cursor:pointer;text-decoration:none}
button.garis,.tombol.garis{background:transparent;color:var(--utama)}button.bahaya{border-color:var(--merah);background:var(--merah)}
form.sebaris{display:inline}.kisi{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.kisi .kartu{margin:0}.ikon{font-size:22px;display:block}.angka{font-size:20px;font-weight:800;display:block}
.dua{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:12px 0}.dua .kartu{margin:0}
.donat{display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:center}.donat .persen{font:800 26px system-ui,sans-serif;fill:var(--teks)}.donat .ket{font:13px system-ui,sans-serif;fill:var(--redup)}
.legenda{list-style:none;margin:0;padding:0;flex:1;min-width:190px;font-size:14px}.legenda li{display:flex;gap:8px;align-items:center;padding:3px 0}.legenda li span{flex:1}.legenda i{width:12px;height:12px;border-radius:4px;display:inline-block;flex:none}
.legenda.datar{display:flex;gap:16px;margin-top:8px;color:var(--redup)}
.batang{display:flex;gap:8px;align-items:stretch;height:170px}.kol{flex:1;display:flex;flex-direction:column;align-items:center;text-decoration:none;color:var(--redup);font-size:12px}
.tumpuk{flex:1;width:100%;max-width:36px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;border-bottom:1px solid var(--garis);margin:3px 0}.tumpuk i{display:block;width:100%}.tumpuk i:first-child{border-radius:4px 4px 0 0}
table{width:100%;border-collapse:collapse;margin-top:6px}td,th{text-align:left;padding:4px 6px;border-bottom:1px solid var(--garis)}
.baris{display:flex;gap:12px;justify-content:space-between;align-items:center;flex-wrap:wrap}.aksi{display:flex;gap:8px;flex-wrap:wrap}.orang{display:flex;gap:12px;align-items:center}
.avatar{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-weight:800;color:#fff;flex:none}
.kartu.lunas-k{border-left:5px solid #2a78d6}.kartu.belum-k{border-left:5px solid #eda100}.kartu.telat-k{border-left:5px solid var(--merah)}
.lencana{font-size:12px;font-weight:700;padding:2px 9px;border-radius:99px}.lunas{background:#e4effc;color:#14498a}.belum{background:#fdf0cf;color:#6e4a00}.telat{background:#fbe2e1;color:#8f1f1c}
.pilih{display:flex;gap:8px;overflow-x:auto;padding:4px 0}.pilih a{white-space:nowrap;padding:6px 14px;border-radius:99px;border:1px solid var(--garis);background:#fff;text-decoration:none;font-size:14px}.pilih a.aktif{background:var(--utama);border-color:var(--utama);color:#fff;font-weight:700}
a.pintu{text-decoration:none;color:var(--teks)}
.batang.padat{gap:4px}.batang.padat .tumpuk{border-radius:2px 2px 0 0}.batang.padat .nilai{display:none}.batang.padat .bln{font-size:10px;min-height:14px}
select{display:block;width:100%;font:inherit;padding:10px;margin-top:4px;border:1px solid var(--garis);border-radius:10px;background:#fff}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}
.kecil{font-size:13px;color:var(--redup)}.catatan{background:#fff4d6;padding:8px 12px;border-radius:10px;font-size:14px}.galat{color:var(--merah)}
@media(max-width:560px){.dua{grid-template-columns:1fr}.kisi .kartu{padding:10px;font-size:13px}.kisi .angka{font-size:15px}.batang{gap:4px}}`;

export function halaman(judul, isi, { status = 200, masuk = false, skrip = "" } = {}) {
  const nonce = skrip ? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("") : "";
  const tautan = (ke, nama) => `<a href="${ke}"${judul === nama ? ' class="aktif"' : ""}>${nama}</a>`;
  const menu = masuk
    ? tautan("/app", "Ringkasan") + tautan("/catat", "Catat") + tautan("/riwayat", "Riwayat") + tautan("/akun", "Akun")
    : `<a href="/masuk">Masuk</a><a href="/daftar">Daftar</a>`;
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)} · OjolBersih</title><style>${CSS}</style></head>
<body><header><div><b>🛵 OjolBersih</b>${menu}</div></header><main>${isi}</main>${skrip ? `<script nonce="${nonce}">${skrip}</script>` : ""}</body></html>`;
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
