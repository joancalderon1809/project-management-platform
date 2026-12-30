import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: mode === 'browser' ? './' : '/',
  plugins: [react()],
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  build: { outDir: mode === 'browser' ? 'dist/browser' : 'dist/web', target: 'es2023', chunkSizeWarningLimit: 700 },
  server: { proxy: mode === 'browser' ? undefined : { '/api': 'http://localhost:3000' } },
}))
