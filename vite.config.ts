import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { port: 5310, strictPort: false },
  worker: { format: 'es' },
  build: { target: 'esnext', chunkSizeWarningLimit: 2000 },
})
