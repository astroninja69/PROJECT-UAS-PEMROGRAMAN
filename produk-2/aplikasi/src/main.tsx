import { MotionConfig } from 'framer-motion'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/toast'
import './index.css'
import { initSmoothScroll } from './lib/smoothScroll'
import { AppProvider } from './state/app'

initSmoothScroll()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <ToastProvider>
          <AppProvider>
            <App />
          </AppProvider>
        </ToastProvider>
      </HashRouter>
    </MotionConfig>
  </StrictMode>,
)
