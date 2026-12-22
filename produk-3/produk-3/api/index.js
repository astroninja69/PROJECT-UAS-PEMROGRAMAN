// Titik masuk Vercel Function: semua jalur diarahkan ke sini lewat vercel.json.
import { tangani } from "../src/app.js";

const jalankan = (req) => tangani(req, process.env);
export const GET = jalankan;
export const POST = jalankan;
export const HEAD = jalankan;
