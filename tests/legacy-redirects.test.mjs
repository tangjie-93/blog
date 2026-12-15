import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { writeLegacyArticleRedirects } from '../docs/.vitepress/legacyRedirects.mjs'

const rules = readFileSync(new URL('../docs/public/_redirects', import.meta.url), 'utf8')

test('GitHub Pages fallback sends legacy links straight to matching canonical articles', t => {
    const output = mkdtempSync(join(tmpdir(), 'blog-legacy-test-'))
    t.after(() => rmSync(output, { recursive: true, force: true }))
    writeLegacyArticleRedirects(output, rules, new URL('https://jamestang.cn/'))

    for (const [oldFile, currentPath] of [
        ['articles/ai/16-AI出海副业从0到1实战指南.html', '/articles/going-global/01-AI出海副业从0到1实战指南'],
        ['articles/langchain/04、RAG基础链路.html', '/articles/langchain/04-rag-pipeline'],
        ['articles/其他/index.html', '/articles/git/'],
    ]) {
        const html = readFileSync(join(output, oldFile), 'utf8')
        const expected = new URL(currentPath, 'https://jamestang.cn/').href
        assert.ok(html.includes(`rel="canonical" href="${expected}"`))
        assert.ok(html.includes(`http-equiv="refresh" content="0;url=${expected}"`))
        assert.ok(html.includes(`<a href="${expected}">`))
    }
    assert.deepEqual(readdirSync(output), ['articles'])
})
