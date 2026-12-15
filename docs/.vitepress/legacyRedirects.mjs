import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * 用边缘层的文章迁移规则生成 GitHub Pages 静态兜底，避免维护两份目标列表。
 * @param {string} outDir 构建输出目录。
 * @param {string} rulesText 已受版本控制的 `_redirects` 文件内容。
 * @param {URL} canonicalRoot 主站规范地址的根目录。
 */
export function writeLegacyArticleRedirects(outDir, rulesText, canonicalRoot) {
    const redirects = new Map()
    for (const line of rulesText.split('\n')) {
        const [source, destination, code] = line.trim().split(/\s+/)
        if (code !== '301' || !source.startsWith('/articles/') || !destination.startsWith('/articles/') || source.includes('*')) continue
        const pathname = decodeURIComponent(source.slice(1))
        const file = pathname.endsWith('/') ? `${pathname}index.html` : pathname.endsWith('.html') ? pathname : `${pathname}.html`
        if (redirects.has(file)) continue
        redirects.set(file, new URL(`${canonicalRoot.pathname.replace(/\/$/, '')}${destination}`, canonicalRoot).href)
    }

    for (const [file, destination] of redirects) {
        const path = join(outDir, file)
        const href = destination.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
        mkdirSync(dirname(path), { recursive: true })
        writeFileSync(path, `<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><title>页面已迁移</title><link rel="canonical" href="${href}"><meta http-equiv="refresh" content="0;url=${href}"></head><body><p>页面已迁移，请访问<a href="${href}">新地址</a>。</p></body></html>\n`)
    }
}
