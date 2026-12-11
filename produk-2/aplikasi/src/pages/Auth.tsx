import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Eye, EyeOff, Link2Off, MailCheck, Play, RotateCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useToast } from '../components/toast'
import { Button, CountUp, Field, Logo, Notice, Segmented } from '../components/ui'
import { AuthError, requestReset, resetPassword } from '../lib/storage'
import { useApp } from '../state/app'

type Mode = 'login' | 'register' | 'forgot' | 'reset'
type Errors = Partial<Record<'name' | 'email' | 'password' | 'confirm' | 'form', string>>

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

export default function Auth({ mode }: { mode: Mode }) {
  const { user, login, register, loginDemo, logout } = useApp()
  const nav = useNavigate()
  const loc = useLocation()
  const toast = useToast()
  const from = (loc.state as { from?: string } | null)?.from ?? '/app/overview'
  const [name, setName] = useState('')
  const [shop, setShop] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState<{ message: string; devLink?: string } | null>(null)
  const token = new URLSearchParams(loc.search).get('token') ?? ''
  const recover = mode === 'forgot' || mode === 'reset'

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const err: Errors = {}
    if (mode === 'register' && !name.trim()) err.name = 'Nama wajib diisi.'
    if (mode !== 'reset' && !emailOk(email)) err.email = 'Masukkan email yang valid.'
    if (mode === 'login' && !password) err.password = 'Isi kata sandi.'
    if (mode === 'register' || mode === 'reset') {
      if (password.length < 8) err.password = 'Minimal 8 karakter.'
      if (confirm !== password) err.confirm = 'Konfirmasi kata sandi tidak sama.'
    }
    setErrors(err)
    if (Object.keys(err).length) return
    setBusy(true)
    try {
      if (mode === 'login') {
        await login(email, password)
        nav(from, { replace: true })
      } else if (mode === 'forgot') {
        setSent(await requestReset(email))
      } else if (mode === 'reset') {
        await resetPassword(token, password)
        if (user) logout() // semua sesi lama sudah dikeluarkan di server
        toast({ tone: 'success', title: 'Kata sandi diperbarui', text: 'Silakan masuk dengan kata sandi baru.' })
        nav('/masuk', { replace: true })
      } else {
        await register({ name, shop, email, password })
        toast({ tone: 'success', title: 'Akun dibuat', text: 'Data kamu tersimpan aman di akun ini.' })
        nav('/app/kalkulator', { replace: true })
      }
    } catch (ex) {
      if (ex instanceof AuthError) setErrors({ [ex.field ?? 'form']: ex.message })
      else setErrors({ form: 'Terjadi kesalahan. Coba lagi.' })
    } finally {
      setBusy(false)
    }
  }

  const demo = () => {
    loginDemo()
    nav('/app/overview', { replace: true })
  }

  const title = mode === 'login' ? 'Masuk ke akun Anda' : mode === 'register' ? 'Buat akun gratis' : mode === 'forgot' ? 'Atur ulang kata sandi' : 'Buat kata sandi baru'
  const sub =
    mode === 'login'
      ? 'Lanjutkan memantau untung setiap produk.'
      : mode === 'register'
        ? 'Daftar dalam satu menit. Tanpa kartu kredit.'
        : mode === 'forgot'
          ? 'Kami kirim tautan untuk membuat kata sandi baru ke email akunmu.'
          : 'Kata sandi baru menggantikan yang lama di semua perangkat.'
  const showSubmit = !(mode === 'forgot' && sent) && !(mode === 'reset' && !token)
  const pwToggle = (
    <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:text-ink">
      {show ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  )

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex min-h-dvh gap-4 p-4">
      <div className="flex min-w-0 flex-1 flex-col px-2 py-4 sm:px-10 lg:px-16">
        <Link to="/" aria-label="Kembali ke beranda" className="self-start">
          <Logo />
        </Link>
        <div className="flex flex-1 items-center justify-center py-10">
          <motion.form key={mode} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} onSubmit={submit} noValidate className="flex w-full max-w-[420px] flex-col gap-5">
            <div>
              <h1 className="text-[30px] font-bold tracking-[-0.035em] sm:text-[34px]">{title}</h1>
              <p className="mt-2 text-[15px] text-muted">{sub}</p>
            </div>
            {!recover && (
              <Segmented
                id="auth"
                className="w-full [&>button]:flex-1"
                value={mode}
                onChange={(v) => nav(v === 'login' ? '/masuk' : '/daftar', { state: loc.state })}
                options={[
                  { value: 'login', label: 'Masuk' },
                  { value: 'register', label: 'Daftar' },
                ]}
              />
            )}
            {mode === 'register' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="Rina Ardiyanti" />
                <Field label="Nama toko (opsional)" value={shop} onChange={(e) => setShop(e.target.value)} placeholder="Toko Rina" />
              </div>
            )}
            {mode === 'forgot' && sent && (
              <Notice tone="good" icon={<MailCheck size={19} />} title="Cek email kamu">
                <p>{sent.message} Tekan tombol di email itu dalam 30 menit.</p>
                <p>Tidak ada di kotak masuk? Periksa folder Spam atau Promosi.</p>
                {sent.devLink && (
                  <a href={sent.devLink} className="font-semibold text-brand underline">
                    [Uji lokal] Buka tautan atur ulang
                  </a>
                )}
              </Notice>
            )}
            {mode === 'reset' && !token && (
              <Notice
                tone="warn"
                icon={<Link2Off size={19} />}
                title="Tautan tidak lengkap"
                action={
                  <Button size="sm" icon={<RotateCw size={15} />} onClick={() => nav('/lupa-sandi')}>
                    Minta tautan baru
                  </Button>
                }
              >
                <p>Buka tautan dari email persis seperti yang dikirim. Tautan hanya berlaku 30 menit dan sekali pakai.</p>
              </Notice>
            )}
            {(mode === 'login' || mode === 'register' || (mode === 'forgot' && !sent)) && (
              <Field label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} placeholder="nama@toko.com" />
            )}
            {(mode === 'login' || mode === 'register' || (mode === 'reset' && token)) && (
              <Field
                label={mode === 'reset' ? 'Kata sandi baru' : 'Kata sandi'}
                type={show ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
                hint={mode !== 'login' ? 'Minimal 8 karakter.' : undefined}
                suffix={pwToggle}
              />
            )}
            {(mode === 'register' || (mode === 'reset' && token)) && (
              <Field label="Ulangi kata sandi" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={errors.confirm} />
            )}
            {mode === 'login' && (
              <Link to="/lupa-sandi" className="-mt-2 self-end text-[13px] font-semibold text-brand hover:underline">
                Lupa kata sandi?
              </Link>
            )}
            <AnimatePresence>
              {errors.form && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="alert" className="rounded-2xl bg-bad-soft px-4 py-3 text-[13px] font-medium text-bad">
                  {errors.form}
                </motion.p>
              )}
            </AnimatePresence>
            {showSubmit && (
              <Button type="submit" size="lg" block disabled={busy} iconRight={<ArrowRight size={18} />}>
                {busy ? 'Memproses…' : mode === 'login' ? 'Masuk' : mode === 'register' ? 'Buat Akun' : mode === 'forgot' ? 'Kirim Tautan' : 'Simpan Kata Sandi'}
              </Button>
            )}
            {recover ? (
              <>
                <Link to="/masuk" className="inline-flex items-center gap-2 self-center text-[14px] font-semibold text-navy hover:underline">
                  <ArrowLeft size={16} /> Kembali ke halaman masuk
                </Link>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 text-[12px] text-muted">
                  <span className="h-px flex-1 bg-line" /> atau <span className="h-px flex-1 bg-line" />
                </div>
                <motion.button type="button" onClick={demo} whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }} className="mesh-card flex items-center gap-3 rounded-[20px] p-4 text-left">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-navy">
                    <Play size={16} />
                  </span>
                  <span className="flex-1">
                    <span className="block text-[14px] font-bold">Coba akun demo</span>
                    <span className="block text-[12px] text-muted">8 produk contoh, tanpa daftar</span>
                  </span>
                  <ArrowRight size={18} className="text-navy" />
                </motion.button>
              </>
            )}
          </motion.form>
        </div>
      </div>
      <div className="mesh relative hidden w-[46%] max-w-[700px] flex-col justify-end gap-6 overflow-hidden rounded-[36px] p-14 lg:flex">
        <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }} className="glass w-[340px] rounded-[28px] p-6 shadow-[0_24px_50px_-16px_rgb(20_43_77/0.3)]">
          <p className="text-[13px] text-muted">Harga jual minimum Kaos Polos</p>
          <p className="mt-1 text-[36px] font-bold tracking-tight">
            <CountUp value={51525} />
          </p>
          <p className="text-[12px] text-muted">untuk target untung Rp10.000 per unit</p>
        </motion.div>
        <p className="max-w-[520px] text-[40px] font-bold leading-[1.1] tracking-[-0.035em]">Tahu untungnya, kendalikan bisnismu.</p>
      </div>
    </motion.div>
  )
}
