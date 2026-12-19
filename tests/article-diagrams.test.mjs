import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createMarkdownRenderer } from 'vitepress'
import { compileTemplate } from 'vue/compiler-sfc'

const docs = fileURLToPath(new URL('../docs', import.meta.url))

test('article SVG figures survive Markdown rendering and Vue client compilation', async () => {
  const markdown = await createMarkdownRenderer(docs, {}, '/')
  const root = join(docs, 'articles')
  const failures = []
  let count = 0

  for (const file of readdirSync(root, { recursive: true }).filter(file => file.endsWith('.md')).sort()) {
    const source = readFileSync(join(root, file), 'utf8')
    if (!source.includes('<svg')) continue

    const html = markdown.render(source)
    for (const [figure] of html.matchAll(/<figure\b[^>]*>\s*<svg\b[\s\S]*?<\/svg>\s*<\/figure>/g)) {
      count++
      const { errors } = compileTemplate({ source: figure, filename: file, id: 'article-diagram' })
      for (const error of errors) failures.push(`${file}: ${error.message ?? error}`)
      if (!figure.startsWith('<figure class="article-diagram"')) continue
      for (const [label] of figure.matchAll(/<text\b[^>]*>/g)) {
        if (!/\sfill="#[0-9a-f]{6}"/i.test(label) || !/\sfont-size="\d+"/.test(label)) {
          failures.push(`${file}: label needs an explicit fill and size: ${label}`)
        }
      }
    }
  }

  assert.ok(count > 0, 'Expected to find article SVG figures')
  assert.deepEqual(failures, [])
})
