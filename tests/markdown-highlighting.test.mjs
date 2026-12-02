import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { createMarkdownRenderer } from 'vitepress'
import config from '../docs/.vitepress/config.mts'

test('conf and jsp fences retain their labels and render highlighted code without warnings', async () => {
  const warnings = []
  const markdown = await createMarkdownRenderer(
    fileURLToPath(new URL('../docs', import.meta.url)),
    config.markdown,
    '/',
    { warn: message => warnings.push(message) },
  )

  for (const [language, source] of [
    ['conf', '# Redis persistence\nappendonly yes'],
    ['jsp', '<h1>${title}</h1>'],
  ]) {
    const html = markdown.render(`\`\`\`${language}\n${source}\n\`\`\``)
    assert.match(html, new RegExp(`class="language-${language} `))
    assert.match(html, /<span style="--shiki-light:/)
  }

  for (const article of ['Redis详细介绍与使用.md', '阶段3：Web开发基础.md']) {
    const source = readFileSync(new URL(`../docs/articles/后端/java/${article}`, import.meta.url), 'utf8')
    markdown.render(source)
  }

  assert.deepEqual(warnings, [])
})
