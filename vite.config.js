import { defineConfig } from 'vite'
import fs from 'node:fs'

export default defineConfig(({ command }) => ({
  base: './',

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