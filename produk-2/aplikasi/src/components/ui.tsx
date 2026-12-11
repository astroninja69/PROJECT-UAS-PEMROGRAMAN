import { AnimatePresence, animate, motion, useDragControls, useInView, useMotionValue, useReducedMotion, useTransform, type HTMLMotionProps, type Variants } from 'framer-motion'
import { AlertTriangle, TrendingDown, TrendingUp, X } from 'lucide-react'
import { forwardRef, useEffect, useId, useRef, type ReactNode } from 'react'
import type { ProfitStatus } from '../lib/calc'
import { lockScroll } from '../lib/smoothScroll'
import { percent, rupiah } from '../lib/format'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export const spring = { type: 'spring', stiffness: 260, damping: 24 } as const
/** Kurva keluar standar untuk animasi masuk (tween). */
export const EASE = [0.16, 1, 0.3, 1] as const

/* ---------- Button ---------- */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'light'
const variants: Record<Variant, string> = {
  primary: 'bg-navy text-white shadow-[0_10px_24px_-10px_rgb(20_43_77/0.6)] hover:bg-[#1b3863]',
  secondary: 'bg-white text-navy ring-1 ring-line hover:ring-[#cdd6e3]',
  ghost: 'text-navy hover:bg-white/70',
  danger: 'bg-bad text-white hover:bg-[#c63a3a]',
  light: 'bg-white text-navy shadow-card',
}

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg'
  icon?: ReactNode
  iconRight?: ReactNode
  children?: ReactNode
  block?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', icon, iconRight, children, className, block, type = 'button', disabled, ...rest },
  ref,
) {
  const sizes = { sm: 'h-10 px-4 text-[13px] gap-1.5', md: 'h-12 px-5 text-[14px] gap-2', lg: 'h-14 px-7 text-[15px] gap-2' }
  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      whileHover={disabled ? undefined : { scale: 1.02, y: -1 }}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 26 }}
      className={cx(
        'group inline-flex select-none items-center justify-center rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        sizes[size],
        variants[variant],
        // Tombol "block" berbagi baris secara rata bila disandingkan; tombol biasa tidak menyusut.
        block ? 'w-full min-w-0' : 'shrink-0',
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
      {iconRight && <span className="transition-transform duration-200 group-hover:translate-x-0.5">{iconRight}</span>}
    </motion.button>
  )
})

export function IconButton({ label, children, className, ...rest }: HTMLMotionProps<'button'> & { label: string; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.92 }}
      className={cx('inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-ink', className)}
      {...rest}
    >
      {children}
    </motion.button>
  )
}

/* ---------- Card ---------- */

export function Card({ children, className, lift, ...rest }: HTMLMotionProps<'div'> & { lift?: boolean; children?: ReactNode }) {
  return (
    <motion.div
      whileHover={lift ? { y: -2 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 28 }}
      className={cx('rounded-[24px] bg-white shadow-card', lift && 'lift', className)}
      {...rest}
    >
      {children}
    </motion.div>
  )
}

export function CardHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="text-[16px] font-bold tracking-tight text-ink">{title}</h3>
        {sub && <p className="mt-0.5 text-[12px] font-medium text-muted">{sub}</p>}
      </div>
      {right}
    </div>
  )
}

/* ---------- Notice ---------- */

const noticeTone = {
  info: { chip: 'bg-ice text-brand', bar: 'bg-brand' },
  warn: { chip: 'bg-warn-soft text-warn', bar: 'bg-gold' },
  good: { chip: 'bg-good-soft text-good', bar: 'bg-good' },
} as const

/** Kotak pesan: kartu putih, ikon dalam lingkaran berwarna lembut, judul, teks, dan aksi opsional. */
export function Notice({
  tone = 'info',
  icon,
  title,
  children,
  action,
  className,
}: {
  tone?: keyof typeof noticeTone
  icon: ReactNode
  title: string
  children?: ReactNode
  action?: ReactNode
  className?: string
}) {
  const t = noticeTone[tone]
  return (
    <motion.div
      role={tone === 'warn' ? 'alert' : 'status'}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className={cx('relative overflow-hidden rounded-[22px] bg-white p-5 shadow-card ring-1 ring-line/70', className)}
    >
      <span aria-hidden className={cx('absolute inset-y-0 left-0 w-1', t.bar)} />
      <div className="flex gap-4">
        <span aria-hidden className={cx('grid h-10 w-10 shrink-0 place-items-center rounded-2xl', t.chip)}>
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold tracking-tight text-ink">{title}</p>
          {children && <div className="mt-1 flex flex-col gap-1.5 text-[13.5px] leading-relaxed text-muted">{children}</div>}
          {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
        </div>
      </div>
    </motion.div>
  )
}

/* ---------- Status pill ---------- */

export function StatusPill({ status, className }: { status: ProfitStatus; className?: string }) {
  const map = {
    profitable: { label: 'Profitable', cls: 'bg-good-soft text-good', Icon: TrendingUp },
    low: { label: 'Low Margin', cls: 'bg-warn-soft text-warn', Icon: AlertTriangle },
    loss: { label: 'Loss', cls: 'bg-bad-soft text-bad', Icon: TrendingDown },
  }[status]
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold', map.cls, className)}>
      <map.Icon size={13} strokeWidth={2.4} />
      {map.label}
    </span>
  )
}

export const toneText = (status: ProfitStatus) => (status === 'loss' ? 'text-bad' : status === 'low' ? 'text-warn' : 'text-good')

/* ---------- Count-up ---------- */

export function CountUp({ value, format = 'rupiah', sign, className }: { value: number; format?: 'rupiah' | 'percent' | 'int'; sign?: boolean; className?: string }) {
  const reduce = useReducedMotion()
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, margin: '-20px' })
  const fmt = (v: number) => (format === 'rupiah' ? rupiah(v, { sign }) : format === 'percent' ? percent(v, { sign }) : Math.round(v).toLocaleString('id-ID'))
  // MotionValue: angka berubah tiap frame tanpa me-render ulang komponen React.
  const mv = useMotionValue(reduce ? value : 0)
  const text = useTransform(mv, fmt)
  useEffect(() => {
    if (!inView) return
    if (reduce) {
      mv.jump(value)
      return
    }
    const c = animate(mv, value, { duration: 0.6, ease: EASE })
    return () => c.stop()
  }, [value, inView, reduce, mv])
  return (
    <motion.span ref={ref} className={cx('tabular', className)} aria-label={fmt(value)}>
      {text}
    </motion.span>
  )
}

/* ---------- Field ---------- */

export interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label: string
  prefix?: ReactNode
  suffix?: ReactNode
  error?: string
  hint?: string
  wrapClass?: string
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field({ label, prefix, suffix, error, hint, wrapClass, id, className, ...rest }, ref) {
  const auto = useId()
  const fid = id ?? auto
  const describe = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined
  return (
    <div className={cx('flex min-w-0 flex-col gap-1.5', wrapClass)}>
      <label htmlFor={fid} className="text-[13px] font-medium text-muted">
        {label}
      </label>
      <div
        className={cx(
          'flex h-12 items-center gap-2 rounded-2xl bg-white px-4 ring-1 transition-shadow focus-within:ring-2',
          error ? 'ring-bad focus-within:ring-bad' : 'ring-line focus-within:ring-brand',
        )}
      >
        {prefix && <span className="text-[14px] font-medium text-muted">{prefix}</span>}
        <input
          ref={ref}
          id={fid}
          aria-invalid={!!error}
          aria-describedby={describe}
          className={cx('tabular h-full w-full min-w-0 bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#9AA7B8]', className)}
          {...rest}
        />
        {suffix && <span className="shrink-0 text-[13px] font-medium text-muted">{suffix}</span>}
      </div>
      <AnimatePresence initial={false}>
        {error ? (
          <motion.p
            id={`${fid}-err`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-[12px] font-medium text-bad"
            role="alert"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <p id={`${fid}-hint`} className="text-[12px] text-muted">
            {hint}
          </p>
        ) : null}
      </AnimatePresence>
    </div>
  )
})

export function Select({ label, value, onChange, options, id }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; id?: string }) {
  const auto = useId()
  const fid = id ?? auto
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={fid} className="text-[13px] font-medium text-muted">
        {label}
      </label>
      <select
        id={fid}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 rounded-2xl bg-white px-4 text-[15px] font-semibold text-ink outline-none ring-1 ring-line focus:ring-2 focus:ring-brand"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  )
}

/* ---------- Segmented tabs ---------- */

export function Segmented<T extends string>({ value, onChange, options, id, className, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; id: string; className?: string; size?: 'sm' | 'md' }) {
  return (
    <div role="tablist" className={cx('inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-[#e9eef5] p-1 no-scrollbar', className)}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(o.value)}
            className={cx('relative shrink-0 rounded-full font-semibold transition-colors', size === 'sm' ? 'h-8 px-3 text-[12px]' : 'h-10 px-4 text-[13px]', active ? 'text-ink' : 'text-muted hover:text-ink')}
          >
            {active && <motion.span layoutId={`seg-${id}`} transition={{ type: 'spring', stiffness: 380, damping: 32 }} className="absolute inset-0 rounded-full bg-white shadow-[0_2px_8px_rgb(20_43_77/0.1)]" />}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

/* ---------- Modal (desktop: tengah, mobile: bottom sheet) ---------- */

export function Modal({ open, onClose, children, title, labelledBy }: { open: boolean; onClose: () => void; children: ReactNode; title?: string; labelledBy?: string }) {
  const panel = useRef<HTMLDivElement>(null)
  const controls = useDragControls()
  useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    lockScroll(true)
    setTimeout(() => panel.current?.querySelector<HTMLElement>('button, input, select, [href]')?.focus(), 50)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      lockScroll(false)
      prevFocus?.focus?.()
    }
  }, [open, onClose])
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-navy/35 backdrop-blur-[6px]" onClick={onClose} aria-hidden />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={labelledBy ? undefined : title}
            aria-labelledby={labelledBy}
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            drag="y"
            dragControls={controls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            onDragEnd={(_, i) => i.offset.y > 100 && onClose()}
            className="relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[32px] bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-[0_40px_80px_-20px_rgb(20_43_77/0.4)] sm:max-w-[520px] sm:rounded-[32px] sm:p-8"
          >
            <div className="-mt-3 mb-2 flex h-6 cursor-grab touch-none justify-center pt-3 sm:hidden" onPointerDown={(e) => controls.start(e)} aria-hidden>
              <div className="h-1.5 w-10 rounded-full bg-[#d5dce6]" />
            </div>
            <IconButton label="Tutup" onClick={onClose} className="absolute right-4 top-4 hidden sm:inline-flex">
              <X size={18} />
            </IconButton>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/* ---------- Skeleton ---------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('skeleton rounded-2xl', className)} aria-hidden />
}

export function PageSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Memuat">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  )
}

/* ---------- Reveal: fade + slide-up saat masuk layar ---------- */

export function Reveal({ children, className, delay = 0, as = 'div' }: { children: ReactNode; className?: string; delay?: number; as?: 'div' | 'section' }) {
  const Comp = as === 'section' ? motion.section : motion.div
  return (
    <Comp className={className} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-80px' }} transition={{ duration: 0.6, delay, ease: EASE }}>
      {children}
    </Comp>
  )
}

/* ---------- Stagger: anak-anak muncul berurutan (variants + staggerChildren) ---------- */

const staggerParent: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: 0.04 } } }
export const staggerItem: Variants = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } } }

export function Stagger({ children, className, amount = 0.15, as = 'div' }: { children: ReactNode; className?: string; amount?: number; as?: 'div' | 'ul' }) {
  const Comp = as === 'ul' ? motion.ul : motion.div
  return (
    <Comp className={className} variants={staggerParent} initial="hidden" whileInView="show" viewport={{ once: true, amount }}>
      {children}
    </Comp>
  )
}

export function StaggerItem({ children, className, ...rest }: HTMLMotionProps<'div'> & { children?: ReactNode }) {
  return (
    <motion.div variants={staggerItem} className={className} {...rest}>
      {children}
    </motion.div>
  )
}

/* ---------- Progress bar ---------- */

export function Bar({ value, max, color, className }: { value: number; max: number; color: string; className?: string }) {
  const pct = max > 0 ? Math.max(2, Math.min(100, (Math.abs(value) / max) * 100)) : 0
  return (
    <div className={cx('h-2.5 w-full overflow-hidden rounded-full bg-canvas', className)}>
      <motion.div className="h-full origin-left rounded-full" style={{ background: color, width: `${pct}%` }} initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, ease: EASE }} />
    </div>
  )
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cx('inline-flex items-center gap-2', className)}>
      <img src={`${import.meta.env.BASE_URL}brand/mark.png`} alt="" width={40} height={40} className="h-10 w-10 shrink-0 object-contain" draggable={false} />
      <span className={cx('whitespace-nowrap text-[19px] font-extrabold tracking-[-0.03em]', light ? 'text-white' : 'text-[#111827]')}>
        Sisa <span className={light ? 'text-[#60A5FA]' : 'text-brand'}>Untung</span>
      </span>
    </span>
  )
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="mesh-card mb-4 grid h-14 w-14 place-items-center rounded-2xl text-navy">{icon}</div>
      <h3 className="text-[17px] font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-[14px] text-muted">{text}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
