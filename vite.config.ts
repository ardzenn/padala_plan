import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base './' keeps asset paths relative, so dist/ works from any local static server or Capacitor WebView.
export default defineConfig({
  // '/' keeps hashed assets absolute, so deep links like /verify/<id> and /help/<slug> load
  // their JS/CSS correctly when opened directly (shared links). Capacitor serves from root too.
  base: '/',
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4331',
        changeOrigin: false,
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      // Same-origin assets do not need CORS attributes
      name: 'strip-crossorigin',
      transformIndexHtml(html: string) {
        return html.replace(/ crossorigin/g, '')
      },
    },
  ],
})
