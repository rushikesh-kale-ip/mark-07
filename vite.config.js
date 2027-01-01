import { defineConfig } from 'vite'
import fs from 'node:fs'

export default defineConfig(({ command }) => ({
  base: './',
  worker: { format: 'es' },

  build: {
    cssMinify: false,
  },

  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,

    https: command === 'serve'
      ? {
          key: fs.readFileSync('./certs/localhost-key.pem'),
          cert: fs.readFileSync('./certs/localhost.pem')
        }
      : undefined
  }
}))