import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const backdrop = readFileSync(new URL('../docs/.vitepress/theme/components/GlobalNeuralBackdrop.vue', import.meta.url), 'utf8')
const theme = readFileSync(new URL('../docs/.vitepress/theme/index.ts', import.meta.url), 'utf8')
const style = readFileSync(new URL('../docs/.vitepress/theme/style.css', import.meta.url), 'utf8')

test('global neural backdrop mounts once in the layout and stays behind content', () => {
    assert.match(theme, /'layout-top': \(\) => h\(GlobalNeuralBackdrop\)/)
    assert.match(backdrop, /aria-hidden="true"/)
    assert.match(backdrop, /position: fixed/)
    assert.match(backdrop, /z-index: -1/)
    assert.match(backdrop, /pointer-events: none/)
})

test('neural backdrop degrades automatically on narrow screens and reduced motion', () => {
    assert.match(backdrop, /matchMedia\('\(min-width: 900px\)'\)/)
    assert.match(backdrop, /reducedMotion/)
    assert.match(backdrop, /stage\?\.dispose\(\)/)
    assert.match(style, /html\.neural-ready \.Layout::after/)
})
