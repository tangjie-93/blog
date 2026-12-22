import { defineConfig } from 'vitepress'
import type { DefaultTheme, HeadConfig, PageData } from 'vitepress'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { createNavigation } from './navigation.mjs'
import { rewriteArticlePath } from './articleCategories.mjs'
import { writeLegacyArticleRedirects } from './legacyRedirects.mjs'
import { articleGroups, categoryLabels } from './articleTaxonomy.mjs'

const { sidebar: articleSidebar } = createNavigation(fileURLToPath(new URL('../articles', import.meta.url)))
const base = process.env.VITEPRESS_BASE || '/'
const siteUrl = (process.env.VITEPRESS_SITE_URL || 'https://jamestang.cn').replace(/\/+$/, '')
const basePath = base.replace(/\/+$/, '')
/** 三站点统一到 Cloudflare 主站：GitHub Pages 部署在 /blog，但元信息必须指向主站根路径。 */
const canonicalBasePath = (process.env.VITEPRESS_CANONICAL_BASE || base).replace(/\/+$/, '')
const docsDir = fileURLToPath(new URL('..', import.meta.url))
/** Cloudflare Pages 会把 .html 308 重定向到无后缀地址；根路径构建统一使用 clean URL，GitHub Pages 的 /blog 子路径只能保留 .html。 */
const cleanUrls = base === '/'
/** 主站始终使用无后缀地址，canonical / sitemap 必须与之一致；GitHub Pages 构建同理。 */
const canonicalClean = true

/**
 * 侧栏同时驱动“上一篇 / 下一篇”，主站既会把 .html 308 到无后缀地址，
 * 就统一输出 canonical 路径，省掉一次站内跳转；GitHub Pages 子路径构建保留后缀。
 */
function withCleanArticleLinks(groups: Record<string, DefaultTheme.SidebarItem[]>, clean: boolean): Record<string, DefaultTheme.SidebarItem[]> {
  if (!clean) return groups
  const cleanItems = (items: DefaultTheme.SidebarItem[]): DefaultTheme.SidebarItem[] => items.map(item => ({
    ...item,
    ...(item.link?.endsWith('.html') ? { link: item.link.slice(0, -5) } : {}),
    ...(item.items ? { items: cleanItems(item.items) } : {})
  }))
  return Object.fromEntries(Object.entries(groups).map(([key, items]) => [key, cleanItems(items)]))
}

const sidebar = withCleanArticleLinks(articleSidebar, cleanUrls)
const siteTitle = '前端技术积累'
const siteDescription = '记录前端学习与实践，分享 JavaScript、Vue、WebGL、工程化和算法的深入思考。'
const enSiteTitle = 'Tangjie Blog'
const enSiteDescription = 'Notes on frontend engineering, AI applications, and building products.'

/**
 * 站长平台验证标签。token 通过构建环境变量注入，仓库里不落具体值；
 * 变量为空时整条标签不输出，避免各站点带上别人的验证串。
 */
const verificationHead: HeadConfig[] = [
  ['VITEPRESS_GOOGLE_SITE_VERIFICATION', 'google-site-verification'],
  ['VITEPRESS_BING_SITE_VERIFICATION', 'msvalidate.01'],
  ['VITEPRESS_BAIDU_SITE_VERIFICATION', 'baidu-site-verification']
]
  .map(([env, name]) => [process.env[env]?.trim() || '', name] as const)
  .filter(([value]) => value)
  .map(([value, name]) => ['meta', { name, content: value }])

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
function resolveDescription(pageData: PageData): string {
  const fallback = /^en\//i.test(pageData.filePath || '') ? enSiteDescription : siteDescription
  const frontmatter = pageData.frontmatter as Record<string, unknown>
  for (const key of ['description', 'note']) {
    const value = frontmatter[key]
    if (typeof value === 'string' && value.trim()) return truncate(plainText(value.trim()), 150)
  }
  if (!pageData.filePath) return fallback
  if (!pageDescriptions.has(pageData.filePath)) {
    let text = ''
    try {
      text = firstParagraph(readFileSync(join(docsDir, pageData.filePath), 'utf8'))
    } catch {
      text = ''
    }
    pageDescriptions.set(pageData.filePath, truncate(text, 140) || fallback)
  }
  return pageDescriptions.get(pageData.filePath)!
}

/** 过短的摘要补上标题，避免搜索结果里只剩一句没信息量的短语。 */
function pageDescription(pageData: PageData): string {
  const text = resolveDescription(pageData)
  const title = pageData.title?.trim()
  if (title && text.length < 60 && !text.startsWith(title)) return truncate(`${title}｜${text}`, 150)
  return text
}

/** page 已是 rewrite 后的公开路径；主站用无后缀 URL，GitHub Pages 子路径则保留 .html。 */
function absoluteUrl(page: string): string {
  const route = page.replace(/(^|\/)index\.md$/i, '$1').replace(/\.md$/i, canonicalClean ? '' : '.html')
  return new URL(`${canonicalBasePath}/${route}`, siteUrl).href
}

function isoDate(value: unknown): string {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString()
  if (typeof value === 'string' && value.trim()) {
    const date = new Date(value)
    if (!Number.isNaN(date.getTime())) return date.toISOString()
  }
  return ''
}

/** 中英两个文件都存在才输出 hreflang，避免单向标记被搜索引擎忽略。 */
function localeAlternates(page: string): { zh: string; en: string } | null {
  if (page === '404.md') return null
  const isEn = page.startsWith('en/')
  const zhPage = isEn ? page.slice(3) : page
  const enPage = isEn ? page : `en/${page}`
  const exists = (value: string) => {
    const dir = value.replace(/(^|\/)(?:README|index)\.md$/i, '$1')
    return [dir, `${dir}README.md`, `${dir}index.md`].some(path => existsSync(join(docsDir, path)) && path.endsWith('.md'))
  }
  if (!exists(zhPage) || !exists(enPage)) return null
  return { zh: absoluteUrl(zhPage), en: absoluteUrl(enPage) }
}

const homeUrl = new URL(`${canonicalBasePath}/`, siteUrl).href
const articleIndexUrl = new URL(`${canonicalBasePath}/articles/`, siteUrl).href
const feedUrl = `${siteUrl}${canonicalBasePath}/feed.xml`
/** IndexNow 校验文件与推送脚本共用同一个 key，避免两处漂移。 */
const indexNowKey = '9f2c7a41d6b84e0f93c5a8b71e2d6405'

/** 站点实体：首页 @graph 与文章页 author/publisher 复用同一 @id，保证全站指向同一个节点。 */
const websiteId = `${homeUrl}#website`
const organizationLd = {
  '@type': 'Organization',
  '@id': `${homeUrl}#organization`,
  name: siteTitle,
  url: homeUrl,
  logo: { '@type': 'ImageObject', url: `${siteUrl}${canonicalBasePath}/image/blog-mark.svg` },
  sameAs: ['https://github.com/tangjie-93']
}
const authorLd = {
  '@type': 'Person',
  '@id': `${homeUrl}#author`,
  name: '唐杰',
  url: homeUrl,
  sameAs: ['https://github.com/tangjie-93']
}

/** 文章元信息在渲染阶段顺手收集，buildEnd 直接写 RSS，省去二次遍历文件。 */
const feedEntries: Array<{ title: string; description: string; link: string; published: string; updated: string; tags: string[] }> = []

/** 文章页重写后形如 articles/javascript/10、闭包.md，第二段即专题 id。 */
function articleCategory(page: string): string {
  const [, category = ''] = page.split('/')
  return category
}

function categoryLabel(category: string): string {
  return (categoryLabels as Record<string, string>)[category] || category
}

/** 判断页面是否只用于跳转、演示或运营，不进入搜索索引。 */
function isNoindexPage(page: string, frontmatter: Record<string, unknown>): boolean {
  return page === '404.md'
    || /^(?:en\/)?stats\/(?:README|index)\.md$/i.test(page)
    || page === 'stats.md'
    || /\/examples\//.test(page)
    || frontmatter.draft === true
}

const noindexUrls = new Set<string>()

const categoryUrls = new Map<string, string>()

/** 专题没有 README 索引页时不进面包屑，避免指向 404。 */
function categoryUrl(category: string): string {
  if (!categoryUrls.has(category)) {
    const group = articleGroups.find(item => item.categories.includes(category))
    const hasIndex = Boolean(group) && existsSync(join(docsDir, 'articles', group.directory, category, 'README.md'))
    categoryUrls.set(category, hasIndex ? new URL(`${canonicalBasePath}/articles/${encodeURIComponent(category)}/`, siteUrl).href : '')
  }
  return categoryUrls.get(category)!
}

/** 结构化数据用 JSON 字符串注入；转义 < 防止标题里的标签提前闭合 script。 */
function jsonLd(data: Record<string, unknown>): HeadConfig {
  return ['script', { type: 'application/ld+json' }, JSON.stringify(data).replace(/</g, '\\u003c')]
}

/** RSS 是纯文本拼装，标题里的 & < > 必须实体化，否则解析器直接报错。 */
function xmlEscape(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/** RSS 2.0：取最近 30 篇，日期走 RFC 822，同一链接只保留一条。 */
function buildFeed(): string {
  const entries = [...new Map(feedEntries.map(item => [item.link, item])).values()]
    .sort((a, b) => (b.updated || b.published).localeCompare(a.updated || a.published))
    .slice(0, 30)
  const lastBuildDate = new Date(entries[0]?.updated || entries[0]?.published || Date.now()).toUTCString()
  const items = entries.map(item => {
    const date = item.published || item.updated
    return [
      '    <item>',
      `      <title>${xmlEscape(item.title)}</title>`,
      `      <link>${xmlEscape(item.link)}</link>`,
      `      <guid isPermaLink="true">${xmlEscape(item.link)}</guid>`,
      ...(date ? [`      <pubDate>${new Date(date).toUTCString()}</pubDate>`] : []),
      `      <description>${xmlEscape(item.description)}</description>`,
      ...item.tags.slice(0, 3).map(tag => `      <category>${xmlEscape(tag)}</category>`),
      '    </item>'
    ].join('\n')
  })
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    `    <title>${xmlEscape(siteTitle)}</title>`,
    `    <link>${xmlEscape(homeUrl)}</link>`,
    `    <description>${xmlEscape(siteDescription)}</description>`,
    '    <language>zh-CN</language>',
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    ...items,
    '  </channel>',
    '</rss>',
    ''
  ].join('\n')
}

/** 社交卡片图：首页与非文章页用默认图，文章按所属大组换色换标题。 */
const ogGroups: Record<string, string> = {
  languages: '语言与标准',
  engineering: '框架与工程',
  ai: '人工智能',
  backend: '后端',
  graphics: '图形与交互',
  source: '源码与算法',
  indie: '独立开发与出海'
}

function ogKey(page: string): string {
  if (!page.startsWith('articles/')) return 'default'
  const group = articleGroups.find(item => item.categories.includes(articleCategory(page)))
  return group && ogGroups[group.id] ? group.id : 'default'
}

/** 有稳定访问的文章单独出图，其余继续用专题图。 */
const articleCovers: Record<string, string> = {
  '/articles/算法/算法基本思想之贪心算法': 'greedy-algorithm',
  '/articles/webgl/13、WebGL之多个纹理贴图': 'webgl-multiple-textures',
  '/articles/webpack/webpack解决了什么问题？': 'webpack-problems',
  '/articles/python/Python 后端全栈学习路线': 'python-backend-roadmap',
  '/articles/算法/数据结构和算法基础知识总结': 'data-structures-algorithms',
  '/articles/算法/算法基本思想之动态规划': 'dynamic-programming',
  '/articles/算法/leetcode之树专题': 'leetcode-tree',
  '/articles/es6/es6数组flat方法的代码实现': 'es6-array-flat',
  '/articles/javascript/13、javascript之闭包': 'javascript-closure'
}

function ogImage(page: string, title: string): { url: string; alt: string } {
  const key = ogKey(page)
  const isEn = page.startsWith('en/')
  const cover = articleCovers[sitemapPath(page)]
  if (cover) {
    return {
      url: new URL(`${canonicalBasePath}/image/og/articles/${cover}.jpg`, siteUrl).href,
      alt: `${title} · ${siteTitle}`
    }
  }
  return {
    url: new URL(`${canonicalBasePath}/image/og/${isEn ? 'og-en-default' : `og-${key}`}.jpg`, siteUrl).href,
    alt: key === 'default'
      ? (isEn ? `${enSiteTitle} · Frontend & AI engineering notes` : `${siteTitle} · 前端与 AI 工程笔记`)
      : `${ogGroups[key]}专题 · ${siteTitle}`
  }
}

/** 构建期为缺少 alt 的图片补语义描述：logo 用站点名，其余按文件名还原。 */
function imageAlt(src: string): string {
  if (!src || src.includes('blog-mark.svg')) return siteTitle
  let name = src.split(/[?#]/)[0]
  try { name = decodeURIComponent(name) } catch { /* 保留原串 */ }
  name = name.slice(name.lastIndexOf('/') + 1).replace(/\.[a-z0-9]+$/i, '')
  if (!name || /^[0-9a-f]{12,}$/i.test(name)) return '文章配图'
  return name.replace(/[-_]+/g, ' ').trim() || '文章配图'
}

function breadcrumbLd(page: string, title: string, canonical: string): Record<string, unknown> {
  const items: Array<{ name: string; url: string }> = [
    { name: '首页', url: homeUrl },
    { name: '文章', url: articleIndexUrl }
  ]
  const category = articleCategory(page)
  const index = category ? categoryUrl(category) : ''
  if (index) items.push({ name: categoryLabel(category), url: index })
  items.push({ name: title, url: canonical })
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, name: item.name, item: item.url }))
  }
}

const pageLastmod = new Map<string, string>()

/** sitemap 使用 canonical 路径：index 收敛为目录，文章去掉 .html。 */
function sitemapPath(page: string): string {
  return `/${page.replace(/(^|\/)index\.md$/i, '$1').replace(/\.md$/i, '')}`
}

/** 将 VitePress sitemap 条目归一为与源码页面相同的路径格式。 */
function normalizeSitemapPath(value: string): string {
  const path = value.startsWith('/') ? value : `/${value}`
  try {
    return decodeURI(path).replace(/\.html$/i, '')
  } catch {
    return path.replace(/\.html$/i, '')
  }
}

export default defineConfig({
  lang: 'zh-CN',
  title: siteTitle,
  description: siteDescription,
  base,
  sitemap: {
    hostname: siteUrl,
    transformItems: items => items
      .filter(item => !/(?:^|\/)(?:en\/)?stats(?:\/|$)/.test(item.url) && !/\/examples\//.test(item.url) && !noindexUrls.has(normalizeSitemapPath(item.url)))
      .map(item => {
        let path = item.url.startsWith('/') ? item.url : `/${item.url || ''}`
        if (canonicalClean) path = path.replace(/\.html$/, '')
        let key = path
        try { key = decodeURI(path) } catch { key = path }
        const lastmod = pageLastmod.get(key)
        return { ...item, url: `${canonicalBasePath}${path}`, ...(lastmod ? { lastmod } : {}) }
      })
  },
  transformHead({ page, siteData, pageData }) {
    const description = pageDescription(pageData)
    const canonical = absoluteUrl(page)
    const title = pageData.title || siteData.title
    const isEn = page.startsWith('en/')
    const frontmatter = pageData.frontmatter as Record<string, unknown>
    const article = page.startsWith('articles/') && !/(^|\/)(?:index|README)\.md$/i.test(page)
    const published = isoDate(frontmatter.date)
    const updated = isoDate(frontmatter.updated) || published
    // 渲染阶段记录日期，sitemap 生成在渲染之后，可直接复用。
    const lastmod = updated.slice(0, 10)
    if (lastmod) pageLastmod.set(sitemapPath(page), lastmod)
    const tags = Array.isArray(frontmatter.tags)
      ? frontmatter.tags
      : typeof frontmatter.tags === 'string' ? [frontmatter.tags] : []
    const cover = ogImage(page, title)
    const head: HeadConfig[] = [
      ['meta', { name: 'description', content: description }],
      ['link', { rel: 'canonical', href: canonical }],
      ['link', { rel: 'alternate', type: 'application/rss+xml', title: `${siteTitle} RSS`, href: feedUrl }],
      ['meta', { property: 'og:type', content: article ? 'article' : 'website' }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:url', content: canonical }],
      ['meta', { property: 'og:site_name', content: siteData.title }],
      ['meta', { property: 'og:locale', content: isEn ? 'en_US' : 'zh_CN' }],
      ['meta', { property: 'og:image', content: cover.url }],
      ['meta', { property: 'og:image:type', content: 'image/jpeg' }],
      ['meta', { property: 'og:image:width', content: '1200' }],
      ['meta', { property: 'og:image:height', content: '630' }],
      ['meta', { property: 'og:image:alt', content: cover.alt }],
      ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }],
      ['meta', { name: 'twitter:image', content: cover.url }],
      ['meta', { name: 'twitter:image:alt', content: cover.alt }],
      ['meta', { name: 'robots', content: isNoindexPage(page, frontmatter) ? 'noindex,follow' : 'index,follow' }]
    ]
    if (isNoindexPage(page, frontmatter)) noindexUrls.add(sitemapPath(page))
    head.push(...verificationHead)
    if (article && published) head.push(['meta', { property: 'article:published_time', content: published }])
    if (article && updated) head.push(['meta', { property: 'article:modified_time', content: updated }])
    for (const tag of tags.slice(0, 4)) head.push(['meta', { property: 'article:tag', content: String(tag) }])
    const alternates = localeAlternates(page)
    if (alternates) {
      head.push(
        ['link', { rel: 'alternate', hreflang: 'zh-CN', href: alternates.zh }],
        ['link', { rel: 'alternate', hreflang: 'en-US', href: alternates.en }],
        ['link', { rel: 'alternate', hreflang: 'x-default', href: alternates.zh }],
        ['meta', { property: 'og:locale:alternate', content: isEn ? 'zh_CN' : 'en_US' }]
      )
    }
    if (page === 'index.md' || page === 'en/index.md') {
      head.push(jsonLd({
        '@context': 'https://schema.org',
        // 首页用 @graph 一次声明站点、组织、作者，WebSite 只出现一次。
        '@graph': [
          {
            '@type': 'WebSite',
            '@id': websiteId,
            name: siteData.title,
            url: isEn ? new URL(`${canonicalBasePath}/en/`, siteUrl).href : homeUrl,
            description,
            inLanguage: isEn ? 'en' : 'zh-CN',
            publisher: { '@id': organizationLd['@id'] }
          },
          organizationLd,
          authorLd
        ]
      }))
    }
    if (article) {
      const category = articleCategory(page)
      if (!isNoindexPage(page, frontmatter)) {
        feedEntries.push({ title, description, link: canonical, published, updated, tags: tags.map(String) })
      }
      head.push(jsonLd({
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: title,
        description,
        url: canonical,
        mainEntityOfPage: canonical,
        inLanguage: 'zh-CN',
        image: [cover.url],
        ...(published ? { datePublished: published } : {}),
        ...(updated ? { dateModified: updated } : {}),
        author: authorLd,
        publisher: organizationLd,
        isPartOf: { '@id': websiteId },
        ...(tags.length ? { keywords: tags.join(', ') } : {}),
        ...(category ? { articleSection: categoryLabel(category) } : {})
      }), jsonLd(breadcrumbLd(page, title, canonical)))
    }
    return head
  },
  transformHtml(code) {
    // 正文里的 <img> 多为源码直写，缺少 alt；构建期统一按文件名补齐，代码块已转义不受影响。
    return code.replace(/<img\b([^>]*)>/g, (tag, attrs: string) => {
      if (/\balt\s*=/.test(attrs)) return tag
      const src = /\bsrc\s*=\s*["']([^"']*)["']/.exec(attrs)?.[1] ?? ''
      const alt = imageAlt(src)
      if (/\salt(?=[\s/>]|$)/.test(attrs)) return `<img${attrs.replace(/\salt(?=[\s/>]|$)/, ` alt="${alt}"`)}>`
      return `<img alt="${alt}"${attrs}>`
    })
  },
  /**
   * 写出本站抓取规则和随构建域名变化的 Sitemap 地址，并生成订阅和索引验证文件。
   * @param siteConfig 构建配置，使用其中的输出目录。
   */
  buildEnd(siteConfig) {
    const sitemapUrl = new URL(`${canonicalBasePath}/sitemap.xml`, siteUrl).href
    const robotsRules = readFileSync(new URL('./robots-rules.txt', import.meta.url), 'utf8').trimEnd()
    writeFileSync(join(siteConfig.outDir, 'robots.txt'), `${robotsRules}\n\nSitemap: ${sitemapUrl}\n`)
    writeFileSync(join(siteConfig.outDir, 'feed.xml'), buildFeed())
    if (basePath === '/blog' && canonicalBasePath !== basePath) {
      const redirects = readFileSync(join(docsDir, 'public', '_redirects'), 'utf8')
      writeLegacyArticleRedirects(siteConfig.outDir, redirects, new URL(`${canonicalBasePath}/`, siteUrl))
    }
    // IndexNow 要求 key 文件放在站点根目录，用于校验推送方拥有该域名。
    writeFileSync(join(siteConfig.outDir, `${indexNowKey}.txt`), indexNowKey)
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
    build: { chunkSizeWarningLimit: 6000 }, // 本地搜索索引包含全部文章，按需加载，体积超过默认阈值。
    // dev 监听 .vitepress：dist/cache 是构建产物，.temp 里被复制的 tsconfig 会触发全量重载循环，一并忽略。
    server: { watch: { ignored: ['**/.vitepress/dist/**', '**/.vitepress/cache/**', '**/.vitepress/.temp/**/tsconfig.json'] } },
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
  cleanUrls,
  rewrites: rewriteArticlePath,
  head: [['link', { rel: 'icon', href: `${base}image/blog-mark.svg` }]],
  markdown: {
    lineNumbers: true,
    languageAlias: { conf: 'ini', jsp: 'html' },
    config(md) {
      // 迁移过来的文章多数只有 frontmatter 标题、正文没有 `#`，构建期补一个真实 h1。
      md.core.ruler.after('inline', 'article-title', (state) => {
        // parseInline 也会跑 core 链，必须跳过，否则补标题时会无限递归。
        if (state.inlineMode) return
        const env = state.env as { relativePath?: string; frontmatter?: Record<string, unknown> }
        const path = env.relativePath || ''
        const title = env.frontmatter?.title
        if (!path.startsWith('articles/') || env.frontmatter?.layout === 'page') return
        if (typeof title !== 'string' || !title.trim()) return
        if (state.tokens.some(token => token.type === 'heading_open' && token.tag === 'h1')) return
        const [inline] = state.md.parseInline(title.trim(), state.env)
        const open = new state.Token('heading_open', 'h1', 1)
        const close = new state.Token('heading_close', 'h1', -1)
        state.tokens.unshift(open, inline, close)
      })
    }
  },
  themeConfig: {
    logo: '/image/blog-mark.svg',
    /** 英文站只翻译关键页面，语言切换直接回到对应首页，避免生成不存在的文章路径。 */
    i18nRouting: false,
    socialLinks: [{ icon: 'github', link: 'https://github.com/tangjie-93/blog' }],
    search: {
      provider: 'local',
      options: {
        _render: async (source: string, env: { relativePath?: string }, md: { render: (value: string, environment: unknown) => string }) => {
          const frontmatter = source.match(/^---\n([\s\S]*?)\n---/m)?.[1] || ''
          if (/^draft:\s*true\s*$/m.test(frontmatter)) return ''
          return md.render(source, env)
        },
        locales: {
          root: { translations: {
            button: { buttonText: '搜索文章', buttonAriaLabel: '搜索文章' },
            modal: { noResultsText: '没有找到相关内容', resetButtonTitle: '清空搜索',
              footer: { selectText: '选择', navigateText: '切换', closeText: '关闭' } }
          } },
          en: { translations: {
            button: { buttonText: 'Search articles', buttonAriaLabel: 'Search articles' },
            modal: { noResultsText: 'No matching content', resetButtonTitle: 'Clear search',
              footer: { selectText: 'Select', navigateText: 'Toggle', closeText: 'Close' } }
          } }
        }
      }
    }
  },
  /** 中文是默认语言，保留在 root；英文站使用 /en/ 前缀，页面位于 docs/en。 */
  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      title: siteTitle,
      description: siteDescription,
      themeConfig: {
        nav: [
          { text: '首页', link: '/' },
          { text: '文章', link: '/articles/' },
          { text: '脑图', link: '/mindmap/' },
          { text: '标签', link: '/tags/' },
          { text: '时间线', link: '/timeline/' },
          { text: '留言板', link: '/comments/' },
          { text: '关于', link: '/about/' }
        ],
        sidebar,
        outline: { level: [2, 3], label: '文章目录' },
        docFooter: { prev: '上一篇', next: '下一篇' },
        returnToTopLabel: '返回顶部',
        sidebarMenuLabel: '文章导航',
        darkModeSwitchLabel: '外观',
        lightModeSwitchTitle: '切换到浅色模式',
        darkModeSwitchTitle: '切换到深色模式',
      }
    },
    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      title: enSiteTitle,
      description: enSiteDescription,
      themeConfig: {
        nav: [
          { text: 'Home', link: '/en/' },
          { text: 'Articles', link: '/en/articles/' },
          { text: 'Tags', link: '/en/tags/' },
          { text: 'Timeline', link: '/en/timeline/' },
          { text: 'Guestbook', link: '/en/comments/' },
          { text: 'About', link: '/en/about/' }
        ],
        /** 英文站只提供关键页面，文章正文与侧栏仍走中文站。 */
        sidebar: {},
        outline: { level: [2, 3], label: 'On this page' },
        docFooter: { prev: 'Previous', next: 'Next' },
        returnToTopLabel: 'Return to top',
        sidebarMenuLabel: 'Menu',
        darkModeSwitchLabel: 'Appearance',
        lightModeSwitchTitle: 'Switch to light mode',
        darkModeSwitchTitle: 'Switch to dark mode',
      }
    }
  }
})
