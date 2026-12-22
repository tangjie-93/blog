import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { rewriteArticlePath } from '../docs/.vitepress/articleCategories.mjs'

const source = resolve('docs')
const output = resolve('docs/.vitepress/dist')
const base = process.env.VITEPRESS_BASE || '/'
const pages = readdirSync(source, { recursive: true }).map(path => path.replaceAll('\\', '/')).filter(path =>
  path.endsWith('.md') && !path.startsWith('.') && !path.startsWith('public/'))
const failures = []
const sitemap = resolve(output, 'sitemap.xml')
const robots = resolve(output, 'robots.txt')
const hasFullHtml = pages.some(page => {
  const route = rewriteArticlePath(page).replace(/\.md$/, '.html')
  const path = resolve(output, route)
  return existsSync(path) && readFileSync(path, 'utf8').includes('<html')
})
if (hasFullHtml && !existsSync(sitemap)) failures.push('missing sitemap.xml')
if (hasFullHtml && !existsSync(robots)) failures.push('missing robots.txt')
const sitemapUrls = existsSync(sitemap)
  ? new Set([...readFileSync(sitemap, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]))
  : new Set()
if (existsSync(sitemap) && !sitemapUrls.size) failures.push('sitemap.xml has no URLs')
if (existsSync(robots) && !readFileSync(robots, 'utf8').includes('Sitemap:')) failures.push('robots.txt has no Sitemap directive')
for (const page of pages) {
  const route = rewriteArticlePath(page).replace(/\.md$/, '.html')
  const path = resolve(output, route)
  if (!existsSync(path)) { failures.push(`${page}: missing HTML`); continue }
  const html = readFileSync(path, 'utf8')
  if (!html.includes('vp-doc') && !html.includes('VPHome') && !html.includes('class="home-page') && !html.includes('class="skill-library"') && !html.includes('class="blog-list') && !html.includes('class="blog-tags"') && !html.includes('class="topic-library"') && !html.includes('class="tag-index"') && !html.includes('class="timeline-page"') && !html.includes('class="about-page"') && !html.includes('class="signal-page"') && !html.includes('class="visit-stats"')) failures.push(`${page}: missing rendered content`)
  if (!/<link\b[^>]*rel="[^"]*stylesheet[^"]*"[^>]*href="[^"]*\/assets\/style\.[^"]+\.css"/.test(html)) failures.push(`${page}: missing site theme stylesheet`)
  if (html.includes('<html')) {
    if (!/<link\b[^>]*rel="canonical"[^>]*href="https:\/\/[^\"]+"/.test(html)) failures.push(`${page}: missing canonical URL`)
    if (!/<meta\b[^>]*name="description"[^>]*content="[^\"]+"/.test(html)) failures.push(`${page}: missing meta description`)
    const robots = html.match(/<meta\b[^>]*name="robots"[^>]*content="(index|noindex),follow"/)
    if (!robots) failures.push(`${page}: missing robots directive`)
    else {
      const canonical = html.match(/<link\b[^>]*rel="canonical"[^>]*href="([^"]+)"/)
      const canonicalUrl = canonical?.[1]
      const sourceMarkdown = readFileSync(resolve(source, page), 'utf8')
      const frontmatter = sourceMarkdown.match(/^---\n([\s\S]*?)\n---/m)?.[1] || ''
      const isDraft = /^draft:\s*true\s*$/m.test(frontmatter)
      const isExcluded = /^(?:en\/)?stats\/(?:README|index)\.md$/i.test(page)
        || page === 'stats.md'
        || /\/examples\//.test(page)
        || page === '404.md'
        || isDraft
      if (isExcluded && robots[1] !== 'noindex') failures.push(`${page}: excluded page must be noindex`)
      if (!isExcluded && robots[1] !== 'index') failures.push(`${page}: public page must be indexable`)
      if (isDraft && sitemapUrls.size && canonicalUrl && sitemapUrls.has(canonicalUrl)) {
        failures.push(`${page}: draft URL must be absent from sitemap`)
      }
      if (!isExcluded && canonicalUrl && sitemapUrls.size) {
        const sitemapUrl = canonicalUrl.replace(/&amp;/g, '&')
        if (!sitemapUrls.has(sitemapUrl)) failures.push(`${page}: canonical URL missing from sitemap`)
      }
    }
  }
  for (const match of html.matchAll(/<(?:a|img|script|link|embed)\b[^>]*?\s(?:href|src)="([^"]+)"/g)) {
    const url = new URL(match[1].replaceAll('&amp;', '&'), `https://blog.local${base}${route}`)
    if (url.origin !== 'https://blog.local') continue
    if (!url.pathname.startsWith(base)) {
      failures.push(`${page}: outside base ${url.pathname}`)
      continue
    }
    const target = resolve(output, decodeURIComponent(url.pathname.slice(base.length)) || '.')
    if (![target, `${target}.html`, `${target}/index.html`].some(file => existsSync(file) && statSync(file).isFile())) {
      failures.push(`${page}: missing ${url.pathname}`)
    }
  }
}
assert(pages.length > 0, 'No source pages found')
assert.deepEqual([...new Set(failures)], [], 'Built pages must contain content and resolve local links/assets')
console.log(`Verified ${pages.length} rendered pages and their local links/assets.`)
