import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // '/' keeps hashed assets absolute, so deep links like /help/<slug> load
  // their JS/CSS correctly when opened directly (shared links). Capacitor serves from root too.
  base: '/',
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
