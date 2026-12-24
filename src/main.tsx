import '@fontsource-variable/figtree'
import '@fontsource-variable/gabarito'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './style.css'

createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>)

// Utilisation hors ligne, sur le site publié seulement.
if (import.meta.env.MODE === 'production' && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {})
