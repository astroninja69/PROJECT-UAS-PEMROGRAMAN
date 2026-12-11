/**
 * Smooth scroll halaman (Lenis), disinkronkan dengan GSAP ScrollTrigger.
 * - Hanya aktif untuk scroll jendela (landing & dashboard desktop). Di layar sentuh Lenis
 *   membiarkan scroll bawaan perangkat, jadi rasa scroll iOS/Android tidak berubah.
 * - Tidak aktif bila pengguna memilih "kurangi gerakan".
 */
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null

export function initSmoothScroll() {
  if (lenis || typeof window === 'undefined') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  lenis = new Lenis({
    duration: 1.1,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // expo out
    smoothWheel: true,
    wheelMultiplier: 1,
    touchMultiplier: 1.5,
    // Elemen yang punya scroll sendiri tetap scroll normal: modal, drawer, daftar panjang,
    // dan <main> di shell aplikasi layar sempit (di sana yang scroll adalah <main>, bukan jendela).
    prevent: (node) => {
      if (node.closest?.('[role="dialog"], [data-lenis-prevent]')) return true
      const main = node.closest?.('#main')
      return !!main && getComputedStyle(main).overflowY === 'auto'
    },
  })
  // Satu sumber waktu untuk Lenis + GSAP, supaya animasi judul ScrollTrigger tetap sinkron.
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis?.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
}

/** Scroll halus ke elemen / posisi; jatuh ke scroll bawaan bila Lenis tidak aktif. */
export function smoothScrollTo(target: HTMLElement | number, opts: { offset?: number; immediate?: boolean } = {}) {
  if (lenis) {
    lenis.scrollTo(target, { offset: opts.offset ?? 0, immediate: opts.immediate, duration: 1.2 })
    return
  }
  const behavior: ScrollBehavior = opts.immediate ? 'auto' : 'smooth'
  if (typeof target === 'number') window.scrollTo({ top: target, behavior })
  else window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY + (opts.offset ?? 0), behavior })
}

/** Hentikan scroll halaman saat modal/drawer terbuka. */
export function lockScroll(locked: boolean) {
  if (!lenis) return
  if (locked) lenis.stop()
  else lenis.start()
}
