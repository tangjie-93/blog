import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const css = readFileSync(new URL('../docs/.vitepress/theme/style.css', import.meta.url), 'utf8')
const motion = css.slice(css.indexOf('/* 仅独立卡片使用轻微下沉'))

test('hover movement is limited to independent cards with a subtle offset', () => {
  assert.match(css, /--blog-hover-sink:\s*2px;/)
  assert.match(css, /--blog-hover-duration:\s*180ms;/)
  for (const selector of ['.tool-card', '.skill-card', '.home-reading-paths__card', '.blog-list:not(.blog-list--rows) .blog-list__card']) {
    assert.ok(motion.includes(selector), `missing card target ${selector}`)
  }
  assert.match(motion, /translate:\s*0 var\(--blog-hover-sink\)/)
  assert.doesNotMatch(motion.slice(0, motion.indexOf('@media (prefers-reduced-motion: reduce)')), /transform:|!important/)
})

test('navigation, links, form controls and graph nodes have no global hover movement', () => {
  for (const selector of ['a[href]', 'button', 'summary', 'input', 'textarea', 'select', '.article-graph__node', '.el-select__wrapper', '.el-select-dropdown__item']) {
    assert.ok(!motion.includes(selector), `unexpected moving target ${selector}`)
  }
  assert.doesNotMatch(css, /\.link:hover\s*\{\s*translate:/)
  assert.doesNotMatch(css, /:where\(a\[href\]:not\(\.header-anchor\)\)\s*\{\s*display: inline-block/)
  const sidebar = css.slice(css.indexOf('& .VPSidebarItem.level-1 > .item > .link {'), css.indexOf('& .VPSidebarItem .indicator'))
  assert.doesNotMatch(sidebar, /translate/)
  assert.match(sidebar, /background: var\(--blog-hover-bg\)/)
})

test('card movement respects pointer capabilities and reduced motion', () => {
  assert.match(motion, /@media \(hover: hover\) and \(pointer: fine\) and \(prefers-reduced-motion: no-preference\)/)
  assert.match(motion, /@media \(prefers-reduced-motion: reduce\)/)
})

test('isolated comment links and form controls remain stationary', () => {
  const comments = readFileSync(new URL('../docs/.vitepress/theme/comments.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(comments, /translate:/)
  assert.match(comments, /transition:color 180ms ease,background-color 180ms ease/)
  assert.match(comments, /@media \(prefers-reduced-motion:reduce\)/)
})
