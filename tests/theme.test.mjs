import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const html = read('index.html').toString()
const init = html.match(/<script id="theme-init">([\s\S]*?)<\/script>/)[1]

function initialTheme(saved, dark) {
  const meta = {content: html.match(/name="theme-color" content="([^"]+)"/)[1]}
  const document = {documentElement: {dataset: {}}, querySelector: () => meta}
  const localStorage = {
    getItem(key) {
      assert.equal(key, 'mark07-theme')
      if (saved instanceof Error) throw saved
      return saved
    }
  }
  const matchMedia = query => {
    assert.equal(query, '(prefers-color-scheme: dark)')
    return {matches: dark}
  }
  runInNewContext(init, { document, localStorage, matchMedia })
  assert.equal(meta.content, document.documentElement.dataset.theme === 'dark' ? '#17163a' : '#e3eafb')
  return document.documentElement.dataset.theme
}

test('first visit opens light before the application loads, even on dark devices', () => {
  assert.ok(html.indexOf(init) < html.indexOf('</head>'))
  assert.equal(initialTheme(null, true), 'light')
  assert.equal(initialTheme(null, false), 'light')
})

test('the stored choice overrides system preference in both directions', () => {
  assert.equal(initialTheme('light', true), 'light')
  assert.equal(initialTheme('dark', false), 'dark')
})

test('unavailable storage and invalid settings fall back to light', () => {
  assert.equal(initialTheme(new Error('Blocked storage'), true), 'light')
  assert.equal(initialTheme('invalid', true), 'light')
})

test('PWA opening colors match the default page and the side panel stays script-free', () => {
  const manifest = JSON.parse(read('public/manifest.webmanifest'))
  const side = read('public/eclipse.html').toString()
  assert.equal(manifest.background_color, '#e3eafb')
  assert.equal(manifest.theme_color, '#e3eafb')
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
  assert.match(html, /href="\/src\/styles\/launch\.css"/)
})

test('the local font and license are the approved Inter assets', () => {
  const font = read('public/fonts/Inter-Variable.woff2')
  const license = read('public/fonts/OFL.txt').toString()
  assert.equal(createHash('sha256').update(font).digest('hex'),
    'a2e46a1e7f9840d0f73f82010cb9acc0dd4e625de19e29b5b0ecf7ad14d27750')
  assert.match(license, /Copyright 2020 The Inter Project Authors/)
  assert.match(license, /SIL OPEN FONT LICENSE Version 1\.1/)
  assert.match(license, /OTHER DEALINGS IN THE FONT SOFTWARE\./)
})
