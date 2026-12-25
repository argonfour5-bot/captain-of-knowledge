import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

const version: string = JSON.parse(readFileSync('package.json', 'utf8')).version
// "single" mode packs the whole game in one HTML file for a quick preview link.
// The website also gets version.json, so the Android app can see when it is out of date.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  plugins: mode === 'single' ? [react(), viteSingleFile(), { name: 'preview-head', transformIndexHtml: (h: string) => h.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '') }]
    : [react(), { name: 'version-file', generateBundle(this: { emitFile: (f: { type: 'asset'; fileName: string; source: string }) => void }) { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) }) } }],
  build: {
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    sourcemap: false,
    assetsInlineLimit: mode === 'single' ? 1e8 : 0,
  },
}))
