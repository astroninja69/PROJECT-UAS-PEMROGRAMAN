import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // /api dilayani Pages Functions; saat dev jalankan `npm run api` (wrangler pages dev, port 8788).
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8788',
        changeOrigin: true,
        // Di produksi halaman & API satu origin; samakan Origin saat diteruskan lewat proxy dev.
        configure: (proxy) => proxy.on('proxyReq', (req) => req.setHeader('origin', 'http://127.0.0.1:8788')),
      },
    },
  },
})
