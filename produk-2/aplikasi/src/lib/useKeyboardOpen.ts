import { useEffect, useState } from 'react'

/**
 * true selama keyboard layar (HP) kemungkinan terbuka: sebuah kolom ketik sedang fokus
 * di perangkat sentuh, atau visualViewport menyusut jauh.
 *
 * Dipakai untuk menyembunyikan bar yang menempel di bawah layar. Di iOS Safari bar
 * `position: fixed` ikut naik di atas keyboard dan bisa "nyangkut" di tengah layar
 * setelah keyboard ditutup. Saat keyboard tertutup, kita juga memaksa Safari
 * menghitung ulang posisi elemen fixed.
 */
const TYPEABLE = 'input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]), textarea, select, [contenteditable="true"]'

export function useKeyboardOpen() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const touch = window.matchMedia('(pointer: coarse)').matches
    if (!touch) return
    const vv = window.visualViewport
    let blurTimer: number | undefined

    const nudge = () => {
      // Memaksa iOS menghitung ulang elemen fixed setelah keyboard turun.
      window.scrollTo(window.scrollX, window.scrollY + 1)
      window.scrollTo(window.scrollX, window.scrollY - 1)
    }
    const onFocusIn = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.matches(TYPEABLE)) {
        window.clearTimeout(blurTimer)
        setOpen(true)
      }
    }
    const onFocusOut = () => {
      window.clearTimeout(blurTimer)
      // Tunggu sebentar: pindah dari satu kolom ke kolom berikutnya tidak menutup keyboard.
      blurTimer = window.setTimeout(() => {
        const a = document.activeElement
        if (!(a instanceof Element && a.matches(TYPEABLE))) {
          setOpen(false)
          requestAnimationFrame(nudge)
        }
      }, 120)
    }
    const onResize = () => {
      if (!vv) return
      const shrunk = window.innerHeight - vv.height > 150
      const a = document.activeElement
      const typing = a instanceof Element && a.matches(TYPEABLE)
      setOpen(shrunk || typing)
      if (!shrunk && !typing) requestAnimationFrame(nudge)
    }

    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    vv?.addEventListener('resize', onResize)
    return () => {
      window.clearTimeout(blurTimer)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      vv?.removeEventListener('resize', onResize)
    }
  }, [])

  return open
}
