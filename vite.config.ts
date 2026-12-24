import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// « apercu » produit une page unique, sans fichier à côté, facile à partager.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'apercu' ? [viteSingleFile()] : [])],
  build: mode === 'apercu' ? { outDir: 'dist-apercu', copyPublicDir: false } : {},
}))
