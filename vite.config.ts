import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// User site: https://d3la.github.io/ — assets are served from the domain root.
export default defineConfig({
  plugins: [react()],
  base: '/',
})
