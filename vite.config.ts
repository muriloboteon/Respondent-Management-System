import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // The sample respondents.
      '@data': here('./src/data'),
    },
  },
  server: {
    // The project lives in a OneDrive folder, where native file events can be missed and
    // the dev server keeps serving a stale module. Polling catches every change.
    watch: { usePolling: true, interval: 300 },
  },
})
