import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import process from 'node:process'
 
// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.ZC_SLATE_PORT) || 3001,
    proxy: {
      '/server/backend': {
        target: process.env.VITE_BACKEND_URL || 'http://localhost:3000',
        changeOrigin: true,
        rewrite: path => path.replace(/^\/server\/backend/, ''),
      },
    },
  },
})
