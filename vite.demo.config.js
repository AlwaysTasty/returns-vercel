// Runs the site on made-up data: npm run demo
// Firebase is swapped for the in-memory stand-ins in demo/firebase, so nothing
// here can reach the live project. Production builds never use this file.
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath } from 'node:url'

const standIn = (name) => fileURLToPath(new URL(`./demo/firebase/${name}.js`, import.meta.url))

export default defineConfig({
  plugins: [
    vue(),
    { name: 'demo-title', transformIndexHtml: (html) => html.replace('</title>', ' (demo)</title>') },
  ],
  server: { port: 5174, strictPort: true },
  build: { outDir: 'dist-demo' },
  define: { __BUILD_ID__: JSON.stringify('demo') },
  resolve: {
    alias: Object.fromEntries(
      ['app', 'auth', 'firestore', 'storage', 'functions'].map((name) => [`firebase/${name}`, standIn(name)])
    ),
  },
})
