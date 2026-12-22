import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // matches the backend's default CORS_ORIGIN (http://localhost:5175); Docker overrides it with --port 5173
    port: 5175,
    // Polling is needed for hot reload inside Docker on Windows/macOS
    watch: { usePolling: process.env.CHOKIDAR_USEPOLLING === 'true' },
  },
  preview: { port: 5175 },
})
