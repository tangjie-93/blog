import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../docs/.vitepress/theme/style.css', import.meta.url), 'utf8')
const motion = css.slice(css.indexOf('/* 全站共用下沉反馈'))

test('hover feedback shares a visible downward offset without replacing existing transforms', () => {
  assert.match(css, /--blog-hover-sink:\s*4px;/)
  assert.match(css, /--blog-hover-duration:\s*220ms;/)
  for (const selector of ["a[href]", 'button', 'summary', "[role='button']", '.tool-card', '.skill-card', '.el-select__wrapper', '.el-select-dropdown__item']) {
    assert.ok(motion.includes(selector), `missing interactive target ${selector}`)
  }
  assert.match(motion, /translate:\s*0 var\(--blog-hover-sink\)/)
  assert.match(css, /\.Layout aside\.VPSidebar \.VPSidebarItem\.level-1 > \.item > \.link:hover \{\s*translate: 0 var\(--blog-hover-sink\);/)
  assert.doesNotMatch(motion, /transform:\s*(?:translate|none)/)
  assert.match(motion, /transition-property:[^;]*translate[^;]*!important/)
})

test('hover motion respects pointer capabilities, reduced motion and disabled controls', () => {
  assert.match(motion, /@media \(hover: hover\) and \(pointer: fine\) and \(prefers-reduced-motion: no-preference\)/)
  assert.match(motion, /:hover:not\(:disabled, \[disabled\], \[aria-disabled='true'\], \.is-disabled, \.header-anchor\)/)
  assert.match(motion, /@media \(prefers-reduced-motion: reduce\)/)
})

test('isolated comments use the same sink distance with reduced-motion protection', () => {
  const comments = readFileSync(new URL('../docs/.vitepress/theme/comments.ts', import.meta.url), 'utf8')
  assert.match(comments, /translate:0 4px/)
  assert.match(comments, /@media \(hover:hover\) and \(pointer:fine\) and \(prefers-reduced-motion:no-preference\)/)
  assert.match(comments, /@media \(prefers-reduced-motion:reduce\)/)
})

test('nested card actions and SVG node controls do not compound the sink distance', () => {
  assert.match(motion, /:is\(\.tool-card, \.skill-card\):hover :is\(a\[href\], button\) \{ translate: none; \}/)
  assert.match(motion, /\.article-graph__node\s*\{[\s\S]*& :is\(a\[href\], \[role='button'\]\) \{ translate: none; \}/)
  assert.match(css, /:where\(a\[href\]:not\(\.header-anchor\)\) \{ display: inline-block; \}/)
})
