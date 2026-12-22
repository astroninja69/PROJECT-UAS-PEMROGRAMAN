// Basis data. Dengan DATABASE_URL (atau POSTGRES_URL dari Neon di Vercel) memakai Postgres lewat `pg`.
// Tanpa itu (dev lokal dan uji) memakai PGlite: Postgres sungguhan yang jalan di dalam proses Node.
// Semua SQL ditulis dengan placeholder `?` dan diubah ke $1, $2, ...
import { SKEMA } from "./skema.js";

const ubah = (sql) => { let i = 0; return sql.replace(/\?/g, () => `$${++i}`); };

function bungkus(jalankan, tx) {
  const db = {
    async q(sql, ...p) { return (await jalankan(ubah(sql), p)).rows; },
    async satu(sql, ...p) { return (await db.q(sql, ...p))[0] ?? null; },
    async ex(sql, ...p) { return (await jalankan(ubah(sql), p)).jumlah; },
    tx: tx ?? (async () => { throw new Error("transaksi bersarang tidak didukung"); }),
  };
  return db;
}

async function bukaPg(url) {
  const { default: pg } = await import("pg");
  pg.types.setTypeParser(20, Number); // bigint -> number (nilai kami jauh di bawah 2^53)
  const kolam = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
  const hasil = (r) => ({ rows: r.rows, jumlah: r.rowCount ?? 0 });
  const db = bungkus(async (sql, p) => hasil(await kolam.query(sql, p)), async (fn) => {
    const k = await kolam.connect();
    try {
      await k.query("BEGIN");
      const out = await fn(bungkus(async (sql, p) => hasil(await k.query(sql, p))));
      await k.query("COMMIT");
      return out;
    } catch (e) {
      await k.query("ROLLBACK").catch(() => {});
      throw e;
    } finally {
      k.release();
    }
  });
  await kolam.query(`BEGIN; ${SKEMA} COMMIT;`);
  return db;
}

async function bukaPglite(dir) {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir) (await import("node:fs")).mkdirSync(dir, { recursive: true });
  const pgl = dir ? new PGlite(dir) : new PGlite();
  await pgl.waitReady;
  const hasil = (r) => ({ rows: r.rows, jumlah: r.affectedRows ?? 0 });
  const db = bungkus(async (sql, p) => hasil(await pgl.query(sql, p)), (fn) =>
    pgl.transaction((t) => fn(bungkus(async (sql, p) => hasil(await t.query(sql, p)))))
  );
  await pgl.exec(`BEGIN; ${SKEMA} COMMIT;`);
  return db;
}

// Satu koneksi per instance. Bila gagal dibuka, percobaan berikutnya mencoba lagi.
export function ambilDb(env) {
  const url = env.DATABASE_URL || env.POSTGRES_URL;
  // Di Vercel database sementara (PGlite) akan menghapus data diam-diam, jadi wajib Postgres sungguhan.
  if (!url && env.VERCEL_ENV) {
    return Promise.reject(Object.assign(new Error("DATABASE_URL belum diatur di Vercel"), { kode: "BELUM_DIATUR" }));
  }
  const kunci = url ? "pg" : `pglite:${env.PGLITE_DIR || ""}`;
  globalThis.__kasDb ??= new Map();
  if (!globalThis.__kasDb.has(kunci)) {
    const p = (url ? bukaPg(url) : bukaPglite(env.PGLITE_DIR)).catch((e) => {
      globalThis.__kasDb.delete(kunci);
      throw e;
    });
    globalThis.__kasDb.set(kunci, p);
  }
  return globalThis.__kasDb.get(kunci);
}
