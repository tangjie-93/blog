import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../docs/.vitepress/theme/style.css', import.meta.url), 'utf8')

test('toolbox and mindmap clip entry overflow outside the animated roots', () => {
  assert.match(css, /\.Layout\.blog-toolbox \.VPPage > div,\s*\.Layout\.blog-mindmap \.vp-doc\s*\{\s*overflow: clip;\s*\}/)
  assert.doesNotMatch(css, /blog-content-fade-in/)
  assert.doesNotMatch(css, /animation-name\s*:/)
})

test('other pages retain their entry motion and reduced-motion support', () => {
  assert.match(css, /\.vp-doc > div, \.VPPage > div > div \{ animation: blog-content-enter 200ms ease-out; \}/)
  assert.match(css, /@keyframes blog-content-enter\s*\{\s*from \{ transform: translateY\(6px\); \}\s*to \{ transform: translateY\(0\); \}\s*\}/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\}[^}]*animation-duration: \.01ms !important;/)
})
