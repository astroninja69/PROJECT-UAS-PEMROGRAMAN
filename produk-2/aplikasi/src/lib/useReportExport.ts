import { useState } from 'react'
import { useToast } from '../components/toast'
import { useApp } from '../state/app'
import { exportReport } from './export'
import type { Product } from './types'

/** Unduh laporan Excel (.xlsx) dengan status proses dan notifikasi. */
export function useReportExport() {
  const { user, data } = useApp()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const run = async (products: Product[], scope?: string) => {
    if (busy || !products.length) return
    setBusy(true)
    try {
      await exportReport({ products, history: data.history, owner: user?.shop || user?.name || 'Sisa Untung', scope })
      toast({ tone: 'success', title: 'Laporan Excel diunduh', text: 'Buka file .xlsx di Excel, Google Sheets, atau LibreOffice.' })
    } catch (e) {
      console.error(e)
      toast({ tone: 'error', title: 'Laporan gagal dibuat', text: 'Coba lagi dalam beberapa saat.' })
    } finally {
      setBusy(false)
    }
  }
  return { busy, run }
}
