export const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const rp = (n) => "Rp" + Number(n).toLocaleString("id-ID");

const CSS = `:root{--bg:#f5f6f4;--kartu:#fff;--teks:#17231d;--redup:#5d6b63;--garis:#dfe4e0;--utama:#14634a;--merah:#a8281e;--kuning:#8a5a00}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--teks);font:16px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
header{background:var(--kartu);border-bottom:1px solid var(--garis)}header div,main{max-width:760px;margin:0 auto;padding:12px 16px}
header div{display:flex;gap:16px;align-items:center;flex-wrap:wrap}header b{color:var(--utama);font-size:18px;margin-right:auto}
a{color:var(--utama)}h1{font-size:24px;margin:8px 0 12px}h2{font-size:18px;margin:0 0 8px}
.kartu{background:var(--kartu);border:1px solid var(--garis);border-radius:12px;padding:16px;margin:12px 0}.sempit{max-width:420px;margin:32px auto}
label{display:block;font-size:14px;color:var(--redup);margin:8px 0}input{display:block;width:100%;font:inherit;color:var(--teks);padding:10px;margin-top:4px;border:1px solid var(--garis);border-radius:8px}
button,.tombol{display:inline-block;font:inherit;font-size:15px;padding:9px 16px;border-radius:8px;border:1px solid var(--utama);background:var(--utama);color:#fff;cursor:pointer;text-decoration:none}
button.garis,.tombol.garis{background:transparent;color:var(--utama)}button.bahaya{border-color:var(--merah);background:var(--merah)}
form.sebaris{display:inline}.kisi{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.angka{font-size:20px;font-weight:700;display:block}
.baris{display:flex;gap:12px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap}.aksi{display:flex;gap:8px;flex-wrap:wrap}
.lencana{font-size:12px;font-weight:700;padding:2px 8px;border-radius:99px;border:1px solid currentColor}.lunas{color:var(--utama)}.belum{color:var(--kuning)}.telat{color:var(--merah)}
.kecil{font-size:13px;color:var(--redup)}.catatan{background:#fff4d6;padding:8px 12px;border-radius:8px;font-size:14px}.galat{color:var(--merah)}
@media(max-width:480px){.kisi .kartu{padding:10px;font-size:13px;margin:6px 0}.kisi .angka{font-size:15px}}`;

export function halaman(judul, isi, { status = 200, masuk = false } = {}) {
  const menu = masuk
    ? `<a href="/app">Tagihan</a><a href="/kamar">Kamar</a><a href="/akun">Akun</a>`
    : `<a href="/masuk">Masuk</a><a href="/daftar">Daftar</a>`;
  const html = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(judul)} · KosTagih</title><style>${CSS}</style></head>
<body><header><div><b>KosTagih</b>${menu}</div></header><main>${isi}</main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-content-type-options": "nosniff",
      "referrer-policy": "same-origin",
      "cache-control": "no-store",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https:; base-uri 'none'; frame-ancestors 'none'",
    },
  });
}
