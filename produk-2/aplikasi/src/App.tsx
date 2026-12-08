import { motion } from 'framer-motion'
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppShell from './components/AppShell'
import { PageSkeleton } from './components/ui'
import { smoothScrollTo } from './lib/smoothScroll'
import Auth from './pages/Auth'
import Landing from './pages/Landing'
import { useApp } from './state/app'

const Overview = lazy(() => import('./pages/app/Overview'))
const Calculator = lazy(() => import('./pages/app/Calculator'))
const Products = lazy(() => import('./pages/app/Products'))
const Analysis = lazy(() => import('./pages/app/Analysis'))
const Fees = lazy(() => import('./pages/app/Fees'))
const History = lazy(() => import('./pages/app/History'))
const Settings = lazy(() => import('./pages/app/Settings'))

function Page({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}>
      <Suspense fallback={<PageSkeleton />}>{children}</Suspense>
    </motion.div>
  )
}

function Private({ children }: { children: ReactNode }) {
  const { user, checking } = useApp()
  const loc = useLocation()
  if (!user && checking)
    return (
      <div className="grid min-h-dvh place-items-center text-[14px] font-medium text-muted" role="status">
        Memuat akun…
      </div>
    )
  if (!user) return <Navigate to="/masuk" replace state={{ from: loc.pathname }} />
  return <>{children}</>
}

function Guest({ children }: { children: ReactNode }) {
  const { user } = useApp()
  if (user) return <Navigate to="/app/overview" replace />
  return <>{children}</>
}

export default function App() {
  const loc = useLocation()
  const top = loc.pathname.startsWith('/app') ? 'app' : loc.pathname
  useEffect(() => {
    if (!loc.hash) smoothScrollTo(0, { immediate: true })
  }, [loc.pathname, loc.hash])
  return (
    <>
      <div className="aurora" aria-hidden />
      <motion.div key={top} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
        <Routes location={loc}>
          <Route path="/" element={<Landing />} />
          <Route path="/masuk" element={<Guest><Auth mode="login" /></Guest>} />
          <Route path="/daftar" element={<Guest><Auth mode="register" /></Guest>} />
          <Route path="/lupa-sandi" element={<Guest><Auth mode="forgot" /></Guest>} />
          {/* Tanpa Guest: tautan dari email tetap bisa dibuka walau sedang masuk. */}
          <Route path="/reset-sandi" element={<Auth mode="reset" />} />
          <Route path="/app" element={<Private><AppShell /></Private>}>
            <Route index element={<Navigate to="overview" replace />} />
            <Route path="overview" element={<Page><Overview /></Page>} />
            <Route path="kalkulator" element={<Page><Calculator /></Page>} />
            <Route path="produk" element={<Page><Products /></Page>} />
            <Route path="analisis" element={<Page><Analysis /></Page>} />
            <Route path="tarif" element={<Page><Fees /></Page>} />
            <Route path="riwayat" element={<Page><History /></Page>} />
            <Route path="akun" element={<Page><Settings /></Page>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </>
  )
}
