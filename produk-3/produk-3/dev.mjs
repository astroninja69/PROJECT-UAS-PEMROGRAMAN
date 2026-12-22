// Server lokal: node --env-file-if-exists=.env dev.mjs  (database PGlite di .data/ bila DATABASE_URL kosong)
import http from "node:http";
import { tangani } from "./src/app.js";

const env = { MODE: "simulasi", PGLITE_DIR: ".data/pglite", ...process.env };
if (!env.DATABASE_URL && !env.POSTGRES_URL) env.PGLITE_DIR ||= ".data/pglite";
const port = Number(process.env.PORT) || 3000;

http.createServer(async (rq, rs) => {
  const body = ["GET", "HEAD"].includes(rq.method) ? undefined : await new Promise((ok) => { const b = []; rq.on("data", (d) => b.push(d)); rq.on("end", () => ok(Buffer.concat(b))); });
  const req = new Request(`http://${rq.headers.host}${rq.url}`, { method: rq.method, headers: rq.headers, body });
  const res = await tangani(req, env);
  const h = {};
  for (const [k, v] of res.headers) h[k] = v;
  const cookies = res.headers.getSetCookie?.() ?? [];
  if (cookies.length) h["set-cookie"] = cookies;
  rs.writeHead(res.status, h);
  rs.end(Buffer.from(await res.arrayBuffer()));
}).listen(port, () => console.log(`KasPanitia lokal di http://localhost:${port} (MODE=${env.MODE})`));
