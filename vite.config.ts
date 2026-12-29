import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  server: { port: 5310, strictPort: false },
  worker: { format: 'es' },
  build: {
    target: 'esnext',
    chunkSizeWarningLimit: 2000,
    // LAB=1 builds the test page of the solver instead
    rollupOptions: { input: globalThis.process?.env.LAB ? 'src/physics/lab.html' : 'index.html' },
  },
})
