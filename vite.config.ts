import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative Pfade funktionieren sowohl auf GitHub Pages (Projekt-URL)
  // als auch auf einer eigenen Domain oder auf Vercel.
  base: './',
});
