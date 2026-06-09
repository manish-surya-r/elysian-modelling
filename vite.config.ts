import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/elysian-modelling/', // GitHub Pages subdirectory
  resolve: {
    alias: {
      '@': '/src',
    },
  },
})
