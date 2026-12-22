import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// base './' da aplikacija radi i na adresi tipa korisnik.github.io/fochouse/
// `npm run build:single` pravi jedan HTML fajl koji može da se otvori bez servera
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [])],
}))
