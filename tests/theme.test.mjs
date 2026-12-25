import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'

const read = path => readFileSync(new URL('../' + path, import.meta.url))
const html = read('index.html').toString()
const init = html.match(/<script id="theme-init">([\s\S]*?)<\/script>/)[1]

function initialTheme(saved, dark) {
  const document = {documentElement: {dataset: {}}}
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
  return document.documentElement.dataset.theme
}

test('initial palette is set in the head before the application loads', () => {
  assert.ok(html.indexOf(init) < html.indexOf('</head>'))
  assert.equal(initialTheme(null, true), 'dark')
  assert.equal(initialTheme(null, false), 'light')
})

test('the stored choice overrides system preference in both directions', () => {
  assert.equal(initialTheme('light', true), 'light')
  assert.equal(initialTheme('dark', false), 'dark')
})

test('unavailable storage and invalid settings fall back to the system', () => {
  assert.equal(initialTheme(new Error('Blocked storage'), false), 'light')
  assert.equal(initialTheme('invalid', true), 'dark')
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
