import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUp } from 'lucide-react'
import { useEffect, useState, type RefObject } from 'react'
import { smoothScrollTo } from '../lib/smoothScroll'
import { cx } from './ui'

const SHOW_AFTER = 400

/**
 * Tombol "kembali ke atas". Memantau scroll jendela dan (opsional) kontainer scroll lain,
 * mis. <main> di shell aplikasi versi HP. Muncul setelah pengguna menggulir cukup jauh.
 */
export function ScrollTop({ container, className }: { container?: RefObject<HTMLElement | null>; className?: string }) {
  const [show, setShow] = useState(false)
  useEffect(() => {
    const el = container?.current
    const check = () => setShow(window.scrollY > SHOW_AFTER || (el?.scrollTop ?? 0) > SHOW_AFTER)
    check()
    window.addEventListener('scroll', check, { passive: true })
    el?.addEventListener('scroll', check, { passive: true })
    return () => {
      window.removeEventListener('scroll', check)
      el?.removeEventListener('scroll', check)
    }
  }, [container])

  const toTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const behavior: ScrollBehavior = reduce ? 'auto' : 'smooth'
    container?.current?.scrollTo({ top: 0, behavior })
    smoothScrollTo(0, { immediate: reduce })
  }

  return (
    <AnimatePresence>
      {show && (
        <motion.button
          type="button"
          onClick={toTop}
          aria-label="Kembali ke atas"
          title="Kembali ke atas"
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.92 }}
          transition={{ type: 'spring', stiffness: 400, damping: 28 }}
          className={cx(
            'z-40 grid h-12 w-12 place-items-center rounded-full bg-navy text-white shadow-[0_12px_28px_-8px_rgb(20_43_77/0.55)] ring-4 ring-white/70 transition-colors hover:bg-brand',
            className,
          )}
        >
          <ArrowUp size={20} strokeWidth={2.4} />
        </motion.button>
      )}
    </AnimatePresence>
  )
}
