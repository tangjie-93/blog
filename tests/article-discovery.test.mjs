import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import * as Vue from 'vue'
import { parse, compileScript } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import { mapPosts } from '../docs/.vitepress/theme/blog.ts'
import { articleTagLink, relatedArticles, topicArticles } from '../docs/.vitepress/theme/articleDiscovery.ts'

const source = readFileSync(new URL('../docs/.vitepress/theme/components/ArticleConnections.vue', import.meta.url), 'utf8')
const { descriptor, errors } = parse(source)
const render = Vue.compile(descriptor.template.content)

for (const base of ['/', '/blog/']) {
  test(`related reading renders native tag and article links under ${base}`, async () => {
    assert.deepEqual(errors, [])
    const posts = mapPosts([
      { url: '/articles/vue/current.html', frontmatter: { title: '当前文章', tags: ['Vue'] } },
      { url: '/articles/vue/相关? 100%.html', frontmatter: { title: '<script>unsafe</script>', note: '<img src=x onerror=alert(1)>', tags: ['Vue'] } },
    ])
    const post = posts[0]
    const html = await renderToString(Vue.createSSRApp({
      render,
      setup: () => ({ post, related: relatedArticles(posts, post), category: 'Vue', articleTagLink, withBase: path => `${base}${path.slice(1)}` }),
    }))
    assert.match(html, /aria-label="关联阅读"/)
    assert.ok(html.includes(`href="${base}articles/?tag=Vue"`))
    assert.ok(html.includes(`href="${base}articles/vue/%E7%9B%B8%E5%85%B3%3F%20100%25.html"`))
    assert.match(html, /共同标签：Vue/)
    assert.doesNotMatch(html, /<canvas\b/)
    assert.match(html, /&lt;script&gt;unsafe&lt;\/script&gt;/)
    assert.doesNotMatch(html, /<script>|<img/)
  })
}

test('isolated articles do not display fabricated recommendations', async () => {
  const [post] = mapPosts([{ url: '/articles/other/lonely.html', frontmatter: {} }])
  const html = await renderToString(Vue.createSSRApp({
    render,
    setup: () => ({ post, related: [], category: '', articleTagLink, withBase: path => path }),
  }))
  assert.doesNotMatch(html, /<h2>|共同标签|article-connections__list/)
  assert.match(html, /返回文章库/)
})

test('topic indexes list their own articles in reading order and skip the index itself', () => {
  const posts = mapPosts([
    { url: '/articles/vue/10、响应式.html', frontmatter: { title: '响应式' } },
    { url: '/articles/vue/2、this.html', frontmatter: { title: 'this' } },
    { url: '/articles/vue/README.html', frontmatter: { title: 'Vue' } },
    { url: '/articles/react/1、jsx.html', frontmatter: { title: 'JSX' } },
  ])
  assert.deepEqual(topicArticles(posts, 'vue').map(post => decodeURI(post.url)), [
    '/articles/vue/2、this.html', '/articles/vue/10、响应式.html',
  ])
  assert.deepEqual(topicArticles(posts, ''), [])
})

test('article archive opens with the nebula and still honors shared search and tag links', () => {
  const library = readFileSync(new URL('../docs/.vitepress/theme/components/ArticleLibrary.vue', import.meta.url), 'utf8')
  assert.deepEqual(parse(library).errors, [])
  assert.match(library, /<main[^>]*>\s*<ArticleNebula\b/)
  assert.doesNotMatch(library, /library-search|library-reading-path/)
  assert.match(library, /query\.value = filters\.query\s+selectedTag\.value = filters\.tag/)
  assert.match(library, /:query="query" :tag="selectedTag"/)
  assert.match(library, /@click="resetFilters"[^>]*>[\s\S]*?tr\('全部文章'\)/)
  const listSource = readFileSync(new URL('../docs/.vitepress/theme/components/BlogList.vue', import.meta.url), 'utf8')
  const list = parse(listSource, { filename: fileURLToPath(new URL('../docs/.vitepress/theme/components/BlogList.vue', import.meta.url)) }).descriptor
  const script = compileScript(list, {
    id: 'article-list',
    fs: { fileExists: path => { try { readFileSync(path); return true } catch { return false } }, readFile: path => readFileSync(path, 'utf8') },
  })
  assert.ok(script.content.includes('query:'))
  assert.ok(script.content.includes('fitScreen:'))
  assert.match(listSource, /searchArticles\(filterPosts\(posts, props\), props.query\)/)
  assert.match(listSource, /watch\(\[\(\) => props.query/)
  const theme = readFileSync(new URL('../docs/.vitepress/theme/index.ts', import.meta.url), 'utf8')
  assert.match(theme, /h\(ArticleConnections, \{ post \}\)/)
})
