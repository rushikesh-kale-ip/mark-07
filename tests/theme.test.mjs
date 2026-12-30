import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const html = read('index.html').toString()
test('light default and persisted dark selection are applied before React loads', () => {
  assert.match(html, /<html lang="en" data-theme="light">/)
  assert.match(html, /name="theme-color" content="#e0d9f4"/)
  assert.match(html, /localStorage.getItem\("mark07:theme"\)/)
  assert.match(html, /dataset.theme="dark"/)
  assert.match(read('src/main.jsx').toString(), /applyTheme\(theme\)/)
  assert.match(read('src/components/layout/AppHeader.jsx').toString(), /<ThemeToggle/)
  assert.match(read('src/EclipseLogin.jsx').toString(), /<ThemeToggle/)
  assert.match(read('src/styles/theme-polish.css').toString(), /data-theme="dark"/)
})

test('PWA opening colors match the default page and the side panel stays script-free', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'))
  const side = read('public/eclipse.html').toString()
  assert.equal(manifest.background_color, '#e0d9f4')
  assert.equal(manifest.theme_color, '#e0d9f4')
  assert.deepEqual(manifest.icons.map(icon => icon.src), ['mark07-logo-192.png', 'mark07-logo.png'])
  assert.doesNotMatch(side, /<script\b/i)
  for (const page of [html, side]) {
    assert.match(page, /href="\.?\/eclipse\.css"/)
  }
  assert.match(side, /class="eclipse-art"/)
})

test('startup orbit and Salesforce four-dot loader are accessible', () => {
  assert.match(html, /class="launch" role="status" aria-label="Loading MARK 07"/)
  assert.match(html, /class="eclipse-art m07-launch-logo"/)
  assert.match(read('src/components/layout/Launch.jsx').toString(), /className="eclipse-art m07-launch-logo"/)
  assert.match(read('src/components/common/Loader.jsx').toString(), /role="status"/)
  assert.match(read('src/components/common/Loader.jsx').toString(), /<i\/><i\/><i\/><i\/>/)
  assert.match(read('src/styles/launch.css').toString(), /prefers-reduced-motion:reduce/)
  assert.doesNotMatch(read('public/eclipse.css').toString(), /\.launch span/)
  assert.match(read('src/styles/tokens.css').toString(), /--font: var\(--ui-font\)/)
  assert.match(read('public/eclipse.css').toString(), /--ui-font: Roboto,/)
})

test('the local font and license are the approved Roboto assets', () => {
  const font = read('public/fonts/Roboto-Variable.woff2')
  const license = read('public/fonts/Roboto-OFL.txt').toString()
  assert.equal(createHash('sha256').update(font).digest('hex'),
    '60d1b094cd619eb11dc1ef17c1c373596b7477f60ed4bf34574094b03c502359')
  assert.match(license, /Copyright 2011 The Roboto Project Authors/)
  assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/)
  assert.match(license, /OTHER DEALINGS IN THE FONT SOFTWARE\./)
})

test('startup loader has a light surface consistent with the PWA manifest', () => {
  const css = read('src/styles/launch.css').toString()
  assert.match(css, /\.launch\s*\{[^}]*background:var\(--m07-canvas, #e0d9f4\);/)
  assert.match(css, /@keyframes m07-dot-wave/)
})
