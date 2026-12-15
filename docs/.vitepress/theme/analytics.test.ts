import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_ANALYTICS_ORIGIN, isTrackablePath, normalizeTrackPath, resolveAnalyticsOrigin, resolveEntryReferrer } from './analytics.ts'
import { normalizePagePath } from '../../../functions/api/_utils.ts'

test('analytics reports to Cloudflare from every deployment platform', () => {
    assert.equal(resolveAnalyticsOrigin({ hostname: 'tangjie-blog.pages.dev', pathname: '/' }), '')
    assert.equal(resolveAnalyticsOrigin({ hostname: 'jamestang.cn', pathname: '/' }), '')
    assert.equal(resolveAnalyticsOrigin({ hostname: 'tangjie-93.github.io', pathname: '/blog/' }), DEFAULT_ANALYTICS_ORIGIN)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'blog-tangjie.vercel.app', pathname: '/' }), DEFAULT_ANALYTICS_ORIGIN)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'tangjie.me', pathname: '/' }), DEFAULT_ANALYTICS_ORIGIN)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'localhost', pathname: '/' }), null)
    assert.equal(resolveAnalyticsOrigin({ hostname: '127.0.0.1', pathname: '/' }), null)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'localhost', pathname: '/' }, 'https://stats.example.com/'), 'https://stats.example.com')
})

test('tracked paths drop the GitHub Pages base and private pages', () => {
    assert.equal(normalizeTrackPath('/blog/articles/vue/x.html', '/blog/'), '/articles/vue/x')
    assert.equal(normalizeTrackPath('/blog/', '/blog/'), '/')
    assert.equal(normalizeTrackPath('/blog', '/blog/'), '/')
    assert.equal(normalizeTrackPath('/timeline/', '/'), '/timeline/')
    assert.equal(normalizeTrackPath('//double', '/blog/'), '//double')
    assert.equal(isTrackablePath('/articles/vue/x.html'), true)
    assert.equal(isTrackablePath('/timeline/'), true)
    assert.equal(isTrackablePath('/stats/'), false)
    assert.equal(isTrackablePath('/stats'), false)
    assert.equal(isTrackablePath('/404.html'), false)
})

test('tracked paths keep one key per page', () => {
    assert.equal(normalizeTrackPath('/articles/vue/x.html', '/'), '/articles/vue/x')
    assert.equal(normalizeTrackPath('/articles/index.html', '/'), '/articles/')
    assert.equal(normalizeTrackPath('/index.html', '/'), '/')
    assert.equal(normalizeTrackPath('/articles/x?from=home#top', '/'), '/articles/x')
    assert.equal(normalizePagePath('/blog/articles/vue/x.html'), '/articles/vue/x')
    assert.equal(normalizePagePath('/articles/index.html'), '/articles/')
    assert.equal(normalizePagePath('/blog'), '/')
    assert.equal(normalizePagePath('/go/stripe-pricing'), '/go/stripe-pricing')
    assert.equal(normalizePagePath('articles/x'), '')
    assert.equal(normalizePagePath(''), '')
})

test('entry referrer retains local article attribution without confusing lookalike hosts', () => {
    const origin = 'https://example.com'
    assert.equal(resolveEntryReferrer('', origin, '/'), '')
    assert.equal(resolveEntryReferrer(`${origin}/blog/articles/rag/03-%E6%9C%80.html?foo=1`, origin, '/blog/'), '/articles/rag/03-%E6%9C%80')
    assert.equal(resolveEntryReferrer('https://example.com.other.test/', origin, '/'), 'https://example.com.other.test/')
})
