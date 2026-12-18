import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Polling is needed for hot reload inside Docker on Windows/macOS
    watch: { usePolling: process.env.CHOKIDAR_USEPOLLING === 'true' },
  },
})
