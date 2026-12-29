import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const html = read('index.html').toString()
test('light mode is fixed before React loads, including a device with an old dark preference', () => {
  assert.match(html, /<html lang="en" data-theme="light">/)
  assert.match(html, /name="theme-color" content="#ffffff"/)
  assert.doesNotMatch(html, /mark07-theme|data-theme="dark"/)
  for(const path of ['src/EclipseLogin.jsx','src/components/layout/AppHeader.jsx','src/components/pages/Personal.jsx','src/main.jsx'])
    assert.doesNotMatch(read(path).toString(), /ThemeToggle|ThemeProvider|useTheme/)
})

test('PWA opening colors match the default page and the side panel stays script-free', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'))
  const side = read('public/eclipse.html').toString()
  assert.equal(manifest.background_color, '#ffffff')
  assert.equal(manifest.theme_color, '#ffffff')
  assert.deepEqual(manifest.icons.map(icon => icon.src), ['mark07-white-192.png', 'mark07-white-512.png'])
  assert.doesNotMatch(side, /<script\b/i)
  for (const page of [html, side]) {
    assert.match(page, /href="\.?\/eclipse\.css"/)
  }
  assert.match(side, /class="eclipse-art"/)
})

test('the initial logo loading indicator remains accessible without JavaScript', () => {
  assert.match(html, /class="launch" role="status" aria-label="Loading MARK 07"/)
  assert.match(html, /<span aria-hidden="true"><\/span>/)
  assert.doesNotMatch(html, /eclipse-art/)
  assert.match(read('public/eclipse.css').toString(), /\.launch span.*mark07-logo\.png/)
  assert.match(read('src/styles/tokens.css').toString(), /--font: var\(--ui-font\)/)
  assert.doesNotMatch(read('public/eclipse.css').toString(), /Cascadia|monospace/)
  assert.match(read('public/eclipse.css').toString(), /--ui-font: Roboto,/)
  assert.doesNotMatch(read('src/styles/launch.css').toString(), /mark07-orbit|rotate\(360deg\)/)
  const launch = read('src/components/layout/Launch.jsx').toString()
  assert.match(launch, /setTimeout\(.*650\)/)
  assert.match(launch, /prefers-reduced-motion: reduce/)
  assert.match(launch, /loading \|\| opening/)
  assert.doesNotMatch(launch, /visibilitychange/)
  assert.match(launch, /className="launch-wordmark" aria-hidden="true">MARK-07/)
  assert.match(html, /class="launch-wordmark" aria-hidden="true">MARK-07/)
  assert.match(read('src/styles/launch.css').toString(), /safe-area-inset-bottom/)
  assert.match(html, /href="\/src\/styles\/launch\.css"/)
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
