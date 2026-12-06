import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mapPosts, filterPosts } from './blog.ts'
import { articleTagLink, parseArticleFilters, relatedArticles, searchArticles, serializeArticleFilters } from './articleDiscovery.ts'

const posts = mapPosts([
    { url: '/articles/vue/current.html', frontmatter: { title: '组件状态管理', tags: ['Vue', 'JavaScript'], note: '响应式与组件通信' } },
    { url: '/articles/vue/same.html', frontmatter: { title: '生命周期', tags: ['Vue', 'JavaScript'], note: '挂载与清理' } },
    { url: '/articles/react/cross.html', frontmatter: { title: '跨框架组件设计', tags: ['Vue', 'JavaScript'] } },
    { url: '/articles/vue/fallback.html', frontmatter: { title: '专题内补充', tags: [] } },
    { url: '/articles/java/unrelated.html', frontmatter: { title: '后端事务', tags: ['Java'] } },
    { url: '/articles/vue/README.html', frontmatter: { title: '专题首页', tags: ['Vue', 'JavaScript'] } },
])
const current = posts.find(post => post.url.endsWith('/current.html'))!

test('article search combines case-insensitive terms, summaries, tags and category labels', () => {
    assert.deepEqual(searchArticles(posts, '  状态  JS '), [current])
    assert.deepEqual(searchArticles(posts, '响应式 通信'), [current])
    assert.deepEqual(searchArticles(posts, '后端 不存在'), [])
    assert.deepEqual(searchArticles(posts, '  '), posts)
    assert.deepEqual(searchArticles([], 'vue'), [])
    assert.deepEqual(searchArticles(filterPosts(posts, { tag: 'java' }), '组件'), [])
    assert.ok(searchArticles(posts, 'vue').some(post => post.url.endsWith('/fallback.html')))
})

test('article filters restore shareable searches and normalize tag aliases', () => {
    assert.deepEqual(parseArticleFilters('?group=engineering&topic=vue&q=组件+状态&tag=js'), {
        group: 'engineering', category: 'vue', query: '组件 状态', tag: 'JavaScript',
    })
    assert.equal(parseArticleFilters('?topic=vue').group, 'engineering')
    assert.equal(parseArticleFilters('?group=backend&topic=vue').category, '')
    assert.deepEqual(parseArticleFilters('?group=unknown&topic=unknown'), { group: '', category: '', query: '', tag: '' })
    const filters = parseArticleFilters('?topic=vue&tag=js&q=100%25+%26+what%3F')
    const serialized = serializeArticleFilters('?tracking=keep&group=old&tag=old', filters)
    assert.deepEqual(parseArticleFilters(serialized), filters)
    assert.equal(new URLSearchParams(serialized).get('tracking'), 'keep')
    assert.equal(serializeArticleFilters('q=old&tag=old', parseArticleFilters('')), '')
    assert.equal(new URL(articleTagLink('js'), 'https://blog.local').searchParams.get('tag'), 'JavaScript')
})

test('related articles rank shared concepts first and explain same-topic fallback', () => {
    const related = relatedArticles(posts, current)
    assert.deepEqual(related.map(item => item.post.url), [
        '/articles/vue/same.html', '/articles/react/cross.html', '/articles/vue/fallback.html',
    ])
    assert.deepEqual(related[0].sharedTags, ['Vue', 'JavaScript'])
    assert.equal(related[0].sameCategory, true)
    assert.equal(related[1].sameCategory, false)
    assert.deepEqual(related[2].sharedTags, [])
    assert.deepEqual(relatedArticles(posts, current, 0), [])
    assert.equal(relatedArticles(posts, current, 1).length, 1)
    assert.deepEqual(relatedArticles([], current), [])
})

test('related articles exclude self, duplicate URLs and indexes without mutating input', () => {
    const input = [...posts, posts[1]]
    const before = input.map(post => post.url)
    const result = relatedArticles(input, current)
    assert.equal(new Set(result.map(item => item.post.url)).size, result.length)
    assert.ok(result.every(item => item.post.url !== current.url && !item.post.url.endsWith('/')))
    assert.deepEqual(input.map(post => post.url), before)
    assert.deepEqual(relatedArticles([...posts].reverse(), current), relatedArticles(posts, current))
    const [lonely] = mapPosts([{ url: '/articles/other/孤立词条.html', frontmatter: {} }])
    assert.deepEqual(relatedArticles(posts, lonely), [])
})

test('related articles normalize legacy tags and preserve encoded article URLs', () => {
    const [candidate] = mapPosts([{ url: '/articles/中文/什么? 100%.html', frontmatter: { tags: ['js'] } }])
    const related = relatedArticles([candidate], { ...current, tags: ['javascript'] })
    assert.deepEqual(related[0].sharedTags, ['JavaScript'])
    assert.equal(related[0].post.url, candidate.url)
    assert.ok(candidate.url.includes('%3F%20100%25'))
})
