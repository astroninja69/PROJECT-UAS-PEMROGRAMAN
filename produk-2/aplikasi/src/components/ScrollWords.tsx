import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Fragment, useLayoutEffect, useRef, type ElementType } from 'react'

gsap.registerPlugin(ScrollTrigger)

/**
 * Judul yang muncul per kata (GSAP + ScrollTrigger).
 * - mode "scroll": tiap kata naik & menebal mengikuti posisi scroll (scrub), mundur saat scroll ke atas.
 * - mode "load": untuk judul hero di layar pertama, kata muncul berurutan sekali saat halaman dibuka.
 * Pengguna dengan "kurangi gerakan" melihat judul utuh tanpa animasi.
 */
export function ScrollWords({ text, as: Tag = 'h2', className, mode = 'scroll' }: { text: string; as?: ElementType; className?: string; mode?: 'scroll' | 'load' }) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const words = el.querySelectorAll<HTMLElement>('[data-w]')
      if (mode === 'load') {
        gsap.from(words, { yPercent: 110, opacity: 0, rotate: 3, duration: 0.9, ease: 'power4.out', stagger: 0.07, delay: 0.15 })
        return
      }
      gsap.fromTo(
        words,
        { yPercent: 100, opacity: 0.12, rotate: 4, filter: 'blur(6px)' },
        {
          yPercent: 0,
          opacity: 1,
          rotate: 0,
          filter: 'blur(0px)',
          ease: 'power2.out',
          stagger: 0.12,
          scrollTrigger: { trigger: el, start: 'top 88%', end: 'top 52%', scrub: 0.6 },
        },
      )
    })
    return () => mm.revert()
  }, [text, mode])

  const words = text.split(/\s+/).filter(Boolean)
  return (
    <Tag ref={ref} className={className} aria-label={text}>
      {words.map((w, i) => (
        <Fragment key={i}>
          <span aria-hidden className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-bottom">
            <span data-w className="inline-block will-change-transform">
              {w}
            </span>
          </span>
          {i < words.length - 1 && ' '}
        </Fragment>
      ))}
    </Tag>
  )
}
