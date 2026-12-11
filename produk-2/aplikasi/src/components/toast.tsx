import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'

type Tone = 'success' | 'error' | 'info'
interface Toast {
  id: number
  tone: Tone
  title: string
  text?: string
}

const Ctx = createContext<(t: Omit<Toast, 'id'>) => void>(() => {})
export const useToast = () => useContext(Ctx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const n = useRef(0)
  const dismiss = useCallback((id: number) => setList((l) => l.filter((t) => t.id !== id)), [])
  const push = useCallback(
    (t: Omit<Toast, 'id'>) => {
      const id = ++n.current
      setList((l) => [...l.slice(-2), { ...t, id }])
      setTimeout(() => dismiss(id), 4500)
    },
    [dismiss],
  )
  return (
    <Ctx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6" aria-live="polite" role="status">
        <AnimatePresence initial={false}>
          {list.map((t) => {
            const Icon = t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? AlertTriangle : Info
            const color = t.tone === 'success' ? 'text-[#4ADE80]' : t.tone === 'error' ? 'text-[#FF8A8A]' : 'text-gold'
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: -24, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, transition: { duration: 0.2 } }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                onDragEnd={(_, i) => Math.abs(i.offset.x) > 80 && dismiss(t.id)}
                className="pointer-events-auto flex w-full max-w-[380px] items-start gap-3 rounded-[22px] bg-ink p-4 text-white shadow-[0_20px_40px_-12px_rgb(15_27_45/0.5)]"
              >
                <Icon size={20} className={`mt-0.5 shrink-0 ${color}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-bold">{t.title}</p>
                  {t.text && <p className="mt-0.5 text-[13px] text-[#C9D6EA]">{t.text}</p>}
                </div>
                <button type="button" onClick={() => dismiss(t.id)} aria-label="Tutup notifikasi" className="-m-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[#C9D6EA] hover:bg-white/10">
                  <X size={16} />
                </button>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  )
}
