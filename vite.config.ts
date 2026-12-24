import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// "single" mode packs the whole game in one HTML file for a quick preview link.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [react(), viteSingleFile(), { name: 'preview-head', transformIndexHtml: (h: string) => h.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '') }] : [react()],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    sourcemap: false,
    assetsInlineLimit: mode === 'single' ? 1e8 : 0,
  },
}))
