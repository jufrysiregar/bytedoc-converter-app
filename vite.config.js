import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// NOTE: no COOP/COEP headers here on purpose.
// - Production (Vercel) doesn't set them either, so dev now matches prod behaviour.
// - `require-corp` blocked the model CDN fetches (Failed to fetch) for cross-origin
//   responses without CORP headers.
// @imgly/background-removal automatically uses its single-thread fallback when
// SharedArrayBuffer is unavailable.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { chunkSizeWarningLimit: 2400 },
})
