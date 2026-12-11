import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_ANALYTICS_ORIGIN, isTrackablePath, normalizeTrackPath, resolveAnalyticsOrigin } from './analytics.ts'

test('analytics reports to Cloudflare from every deployment platform', () => {
    assert.equal(resolveAnalyticsOrigin({ hostname: 'tangjie-blog.pages.dev', pathname: '/' }), '')
    assert.equal(resolveAnalyticsOrigin({ hostname: 'tangjie-93.github.io', pathname: '/blog/' }), DEFAULT_ANALYTICS_ORIGIN)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'blog-tangjie.vercel.app', pathname: '/' }), DEFAULT_ANALYTICS_ORIGIN)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'tangjie.me', pathname: '/' }), DEFAULT_ANALYTICS_ORIGIN)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'localhost', pathname: '/' }), null)
    assert.equal(resolveAnalyticsOrigin({ hostname: '127.0.0.1', pathname: '/' }), null)
    assert.equal(resolveAnalyticsOrigin({ hostname: 'localhost', pathname: '/' }, 'https://stats.example.com/'), 'https://stats.example.com')
})

test('tracked paths drop the GitHub Pages base and private pages', () => {
    assert.equal(normalizeTrackPath('/blog/articles/vue/x.html', '/blog/'), '/articles/vue/x.html')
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
