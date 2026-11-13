import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('@tensorflow') || id.includes('@teachablemachine')) {
            return 'tf-engine'
          }
          if (id.includes('@tanstack/react-query')) {
            return 'tanstack-query'
          }
          if (id.includes('node_modules')) {
            return 'vendor'
          }
        },
      },
    },
  },
})
