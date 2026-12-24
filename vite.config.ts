import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// « apercu » produit une page unique, sans fichier à côté, facile à partager.
export default defineConfig(({ mode }) => ({
  base: './',
  // Conversion de pages web en PDF : jamais utilisée ici, donc jamais téléchargée.
  resolve: { alias: Object.fromEntries(['html2canvas', 'dompurify', 'canvg'].map((m) => [m, new URL('./src/vide.ts', import.meta.url).pathname])) },
  plugins: [react(), ...(mode === 'apercu' ? [viteSingleFile()] : [])],
  build: mode === 'apercu' ? { outDir: 'dist-apercu', copyPublicDir: false } : {},
}))
