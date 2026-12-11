import { FileSpreadsheet, KeyRound, LogOut, Save, Trash2, UserRound } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../components/app'
import { useToast } from '../../components/toast'
import { Button, Card, CardHead, Field, Modal, Notice } from '../../components/ui'
import { useReportExport } from '../../lib/useReportExport'
import { dateShort } from '../../lib/format'
import { AuthError, changePassword } from '../../lib/storage'
import { useApp } from '../../state/app'

export default function Settings() {
  const { user, data, updateProfile, deleteAccount, logout } = useApp()
  const nav = useNavigate()
  const toast = useToast()
  const [name, setName] = useState(user?.name ?? '')
  const [shop, setShop] = useState(user?.shop ?? '')
  const [pw, setPw] = useState({ old: '', next: '', again: '' })
  const [pwErr, setPwErr] = useState<{ old?: string; next?: string; again?: string }>({})
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [delPw, setDelPw] = useState('')
  const [delErr, setDelErr] = useState<string>()
  const report = useReportExport()
  if (!user) return null

  const closeConfirm = () => {
    setConfirm(false)
    setDelPw('')
    setDelErr(undefined)
  }

  const profileDirty = name.trim() !== user.name || shop.trim() !== user.shop
  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    try {
      await updateProfile({ name, shop })
      toast({ tone: 'success', title: 'Profil disimpan' })
    } catch (err) {
      toast({ tone: 'error', title: 'Profil gagal disimpan', text: err instanceof AuthError ? err.message : undefined })
    }
  }

  const savePw = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: typeof pwErr = {}
    if (!pw.old) errs.old = 'Isi kata sandi lama'
    if (pw.next.length < 8) errs.next = 'Minimal 8 karakter'
    if (pw.again !== pw.next) errs.again = 'Tidak sama dengan kata sandi baru'
    setPwErr(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await changePassword(pw.old, pw.next)
      setPw({ old: '', next: '', again: '' })
      toast({ tone: 'success', title: 'Kata sandi diperbarui' })
    } catch (err) {
      setPwErr({ old: err instanceof AuthError ? err.message : 'Gagal memperbarui kata sandi' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Pengaturan akun" sub={`${user.email} · bergabung ${dateShort(user.createdAt)}`} />

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <CardHead title="Profil" sub="Nama dan toko tampil di sidebar" />
          <form className="mt-5 flex flex-col gap-4" onSubmit={saveProfile} noValidate>
            <Field label="Nama" value={name} onChange={(e) => setName(e.target.value)} error={!name.trim() ? 'Nama wajib diisi' : undefined} autoComplete="name" />
            <Field label="Nama toko" value={shop} onChange={(e) => setShop(e.target.value)} hint="Opsional" />
            <Field label="Email" value={user.email} readOnly disabled hint="Email dipakai untuk masuk dan tidak bisa diubah." />
            <Button type="submit" icon={<Save size={16} />} disabled={!profileDirty || !name.trim()} className="self-start">
              Simpan profil
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title="Kata sandi" sub={user.demo ? 'Akun demo tidak memakai kata sandi.' : 'Disimpan terenkripsi (hash) di server'} />
          {user.demo ? (
            <Notice
              tone="warn"
              icon={<KeyRound size={19} />}
              title="Mode demo"
              className="mt-5 shadow-none"
              action={
                <Button
                  size="sm"
                  onClick={() => {
                    logout()
                    nav('/daftar')
                  }}
                >
                  Buat akun gratis
                </Button>
              }
            >
              <p>Data demo dibuat ulang setiap kali masuk. Buat akun sendiri agar produkmu tersimpan.</p>
            </Notice>
          ) : (
            <form className="mt-5 flex flex-col gap-4" onSubmit={savePw} noValidate>
              <Field label="Kata sandi lama" type="password" autoComplete="current-password" value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} error={pwErr.old} />
              <Field label="Kata sandi baru" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} error={pwErr.next} hint="Minimal 8 karakter" />
              <Field label="Ulangi kata sandi baru" type="password" autoComplete="new-password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} error={pwErr.again} />
              <Button type="submit" icon={<KeyRound size={16} />} disabled={busy} className="self-start">
                {busy ? 'Menyimpan…' : 'Ganti kata sandi'}
              </Button>
            </form>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title="Data kamu" sub={`${data.products.length} produk · ${data.history.length} catatan riwayat`} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={<FileSpreadsheet size={15} />} onClick={() => report.run(data.products)} disabled={!data.products.length || report.busy}>
              {report.busy ? 'Menyusun laporan…' : 'Laporan Excel'}
            </Button>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <CardHead title="Sesi & akun" sub="Keluar dari perangkat ini atau hapus akun" />
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              icon={<LogOut size={16} />}
              onClick={() => {
                logout()
                nav('/masuk')
              }}
            >
              Keluar
            </Button>
            <Button variant="danger" icon={<Trash2 size={16} />} onClick={() => setConfirm(true)}>
              Hapus akun
            </Button>
          </div>
          <p className="mt-3 flex items-center gap-2 text-[12px] text-muted">
            <UserRound size={14} /> Masuk sebagai {user.name}
            {user.shop && ` · ${user.shop}`}
          </p>
        </Card>
      </div>

      <Modal open={confirm} onClose={closeConfirm} labelledBy="acc-del">
        <h2 id="acc-del" className="pr-10 text-[20px] font-bold tracking-tight">
          Hapus akun {user.name}?
        </h2>
        <p className="mt-2 text-[14px] text-muted">Akun, {data.products.length} produk, tarif, dan seluruh riwayat dihapus permanen dari database. Tindakan ini tidak bisa dibatalkan.</p>
        {!user.demo && (
          <div className="mt-4">
            <Field label="Kata sandi" type="password" autoComplete="current-password" value={delPw} onChange={(e) => setDelPw(e.target.value)} error={delErr} hint="Isi untuk memastikan ini memang kamu" />
          </div>
        )}
        <div className="mt-6 flex gap-2">
          <Button block variant="secondary" onClick={closeConfirm}>
            Batal
          </Button>
          <Button
            block
            variant="danger"
            icon={<Trash2 size={16} />}
            disabled={busy || (!user.demo && !delPw)}
            onClick={async () => {
              setBusy(true)
              try {
                await deleteAccount(delPw)
                nav('/')
              } catch (err) {
                setDelErr(err instanceof AuthError ? err.message : undefined)
                toast({ tone: 'error', title: 'Akun gagal dihapus', text: err instanceof AuthError ? err.message : undefined })
              } finally {
                setBusy(false)
              }
            }}
          >
            Hapus permanen
          </Button>
        </div>
      </Modal>
    </>
  )
}
