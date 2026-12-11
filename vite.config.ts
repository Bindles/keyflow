import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Relative asset URLs, so the same build works at a domain root and under a
  // subpath such as /keyflow/app/ (GitHub Pages). There is no client router, so
  // nothing else depends on the document's directory.
  base: './',
  build: {
    // The app is a modern-only local tool; skip legacy lowering for smaller output.
    target: 'es2022',
    cssCodeSplit: true,
    // The app targets current browsers, which all support modulepreload;
    // skipping Vite's legacy polyfill removes it from the initial entry.
    modulePreload: { polyfill: false },
    reportCompressedSize: true,
    sourcemap: false,
  },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
})
