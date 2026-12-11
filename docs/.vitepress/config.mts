import { defineConfig } from 'vitepress'
import type { HeadConfig, PageData } from 'vitepress'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { createNavigation } from './navigation.mjs'
import { rewriteArticlePath } from './articleCategories.mjs'

const { sidebar } = createNavigation(fileURLToPath(new URL('../articles', import.meta.url)))
const base = process.env.VITEPRESS_BASE || '/'
const siteUrl = (process.env.VITEPRESS_SITE_URL || 'https://tangjie-blog.pages.dev').replace(/\/+$/, '')
const basePath = base.replace(/\/+$/, '')
const docsDir = fileURLToPath(new URL('..', import.meta.url))
const siteTitle = '前端技术积累'
const siteDescription = '记录前端学习与实践，分享 JavaScript、Vue、WebGL、工程化和算法的深入思考。'

/** 折叠 Markdown 与 HTML 噪音，只保留一段可读的纯文本。 */
function plainText(value: string): string {
  return value
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/`/g, '')
    .replace(/[*_~|>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** 取正文第一段：跳过 frontmatter、标题、代码块、表格和容器标记。 */
function firstParagraph(markdown: string): string {
  const body = markdown.replace(/^---[\s\S]*?\n---\s*/, '')
  for (const block of body.split(/\n{2,}/)) {
    const value = block.trim()
    if (!value || /^(#|<|\||:::|---|```|>|import\s|export\s|script\s)/.test(value)) continue
    const text = plainText(value)
    if (text.length >= 12) return text
  }
  return ''
}

function truncate(value: string, limit: number): string {
  return value.length > limit ? `${value.slice(0, limit).trimEnd()}…` : value
}

const pageDescriptions = new Map<string, string>()

/** frontmatter 摘要优先，其次正文首段，最后回退到站点描述。 */
function pageDescription(pageData: PageData): string {
  const frontmatter = pageData.frontmatter as Record<string, unknown>
  for (const key of ['description', 'note']) {
    const value = frontmatter[key]
    if (typeof value === 'string' && value.trim()) return truncate(plainText(value.trim()), 150)
  }
  if (!pageData.filePath) return siteDescription
  if (!pageDescriptions.has(pageData.filePath)) {
    let text = ''
    try {
      text = firstParagraph(readFileSync(join(docsDir, pageData.filePath), 'utf8'))
    } catch {
      text = ''
    }
    pageDescriptions.set(pageData.filePath, truncate(text, 140) || siteDescription)
  }
  return pageDescriptions.get(pageData.filePath)!
}

/** page 已是 rewrite 后的公开路径，这里只做 index.md 收敛与 .md → .html。 */
function absoluteUrl(page: string): string {
  const route = page.replace(/(^|\/)index\.md$/i, '$1').replace(/\.md$/i, '.html')
  return new URL(`${basePath}/${route}`, siteUrl).href
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  if (typeof value === 'string' && value.trim()) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date.toISOString()
  }
  return ''
}

export default defineConfig({
  lang: 'zh-CN',
  title: siteTitle,
  description: siteDescription,
  base,
  sitemap: {
    hostname: siteUrl,
    transformItems: items => items.map(item => {
      const path = item.url.startsWith('/') ? item.url : `/${item.url || ''}`
      return { ...item, url: `${basePath}${path}` }
    })
  },
  transformHead({ page, siteData, pageData }) {
    const description = pageDescription(pageData)
    const canonical = absoluteUrl(page)
    const title = pageData.title || siteData.title
    const frontmatter = pageData.frontmatter as Record<string, unknown>
    const article = page.startsWith('articles/') && page !== 'articles/index.md'
    const published = isoDate(frontmatter.date)
    const updated = isoDate(frontmatter.updated) || published
    const tags = Array.isArray(frontmatter.tags)
      ? frontmatter.tags
      : typeof frontmatter.tags === 'string' ? [frontmatter.tags] : []
    const head: HeadConfig[] = [
      ['meta', { name: 'description', content: description }],
      ['link', { rel: 'canonical', href: canonical }],
      ['meta', { property: 'og:type', content: article ? 'article' : 'website' }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:url', content: canonical }],
      ['meta', { property: 'og:site_name', content: siteTitle }],
      ['meta', { property: 'og:locale', content: 'zh_CN' }],
      ['meta', { name: 'twitter:card', content: 'summary' }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }]
    ]
    if (article && published) head.push(['meta', { property: 'article:published_time', content: published }])
    if (article && updated) head.push(['meta', { property: 'article:modified_time', content: updated }])
    for (const tag of tags.slice(0, 4)) head.push(['meta', { property: 'article:tag', content: String(tag) }])
    if (page === '404.md') head.push(['meta', { name: 'robots', content: 'noindex,follow' }])
    return head
  },
  buildEnd(siteConfig) {
    const sitemapUrl = new URL(`${basePath}/sitemap.xml`, siteUrl).href
    writeFileSync(join(siteConfig.outDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl}\n`)
  },
  srcExclude: ['public/**'],
  postRender(context) {
    // VitePress 只自动输出 body teleport，补上 Element Plus 下拉浮层的 SSR 容器。
    for (const [target, content] of Object.entries(context.teleports ?? {})) {
      if (/^#el-popper-container-\d+$/.test(target)) {
        context.teleports!.body = `${context.teleports!.body ?? ''}<div id="${target.slice(1)}">${content}</div>`
      }
    }
  },
  vite: {
    optimizeDeps: { include: ['three'], exclude: ['waline-script-asset?url', 'waline-style-asset?inline'] },
    envDir: fileURLToPath(new URL('../../', import.meta.url)),
    resolve: {
      // iframe 使用自包含 UMD 文件，避免浏览器解析外部模块依赖。
      alias: {
        'waline-script-asset?url': createRequire(import.meta.url).resolve('@waline/client/full') + '?url',
        'waline-style-asset?inline': createRequire(import.meta.url).resolve('@waline/client/style') + '?inline'
      }
    }
  },
  appearance: 'dark',
  cleanUrls: false,
  rewrites: rewriteArticlePath,
  head: [['link', { rel: 'icon', href: `${base}image/blog-mark.svg` }]],
  markdown: {
    lineNumbers: true,
    languageAlias: { conf: 'ini', jsp: 'html' }
  },
  themeConfig: {
    logo: '/image/blog-mark.svg',
    nav: [
      { text: '首页', link: '/' },
      { text: '文章', link: '/articles/' },
      { text: 'AI 工具箱', link: '/skills/' },
      { text: '脑图', link: '/mindmap/' },
      { text: '标签', link: '/tags/' },
      { text: '时间线', link: '/timeline/' },
      { text: '留言板', link: '/comments/' },
      { text: '关于', link: '/about/' }
    ],
    sidebar,
    socialLinks: [{ icon: 'github', link: 'https://github.com/tangjie-93/blog' }],
    search: { provider: 'local', options: { locales: { root: { translations: {
      button: { buttonText: '搜索文章', buttonAriaLabel: '搜索文章' },
      modal: { noResultsText: '没有找到相关内容', resetButtonTitle: '清空搜索',
        footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } }
    } } } } },
    outline: { level: [2, 3], label: '文章目录' },
    docFooter: { prev: '上一篇', next: '下一篇' },
    returnToTopLabel: '返回顶部',
    sidebarMenuLabel: '文章导航',
    darkModeSwitchLabel: '外观',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
  }
})
