import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { appShellPlugin } from './pwa/build.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), appShellPlugin()],
  build: {
    rollupOptions: {
      output: {
        entryFileNames: `assets/app-[hash].js`,
        chunkFileNames: `assets/chunk-[hash].js`,
        assetFileNames: `assets/style-[hash].[ext]`,
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
