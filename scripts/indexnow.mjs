import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/** 与 docs/.vitepress/config.mts 中的 buildEnd 保持一致，key 文件由构建输出。 */
const KEY = '9f2c7a41d6b84e0f93c5a8b71e2d6405'
const ENDPOINT = 'https://api.indexnow.org/indexnow'
const BATCH_SIZE = 10000
const sitemapPath = resolve('docs/.vitepress/dist/sitemap.xml')
const dryRun = process.argv.includes('--dry-run')

if (!existsSync(sitemapPath)) {
  console.error(`未找到 sitemap：${sitemapPath}，请先执行 pnpm build`)
  process.exit(1)
}

const urls = [...readFileSync(sitemapPath, 'utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
  .map(match => match[1].replace(/&amp;/g, '&'))

if (!urls.length) {
  console.error(`sitemap 中没有可推送的 URL：${sitemapPath}`)
  process.exit(1)
}

// host 与 keyLocation 都从首个 URL 推导，主站与 /blog 子路径部署共用同一份脚本。
const origin = new URL(urls[0]).origin
const host = new URL(urls[0]).host
const rootPath = new URL(urls[0]).pathname.endsWith('/')
  ? new URL(urls[0]).pathname
  : new URL(urls[0]).pathname.replace(/[^/]*$/, '')
const keyLocation = `${origin}${rootPath}${KEY}.txt`

if (dryRun) {
  console.log(`[dry-run] 待推送 ${urls.length} 条 URL，分 ${Math.ceil(urls.length / BATCH_SIZE)} 批`)
  console.log(`[dry-run] host=${host} keyLocation=${keyLocation}`)
  process.exit(0)
}

let failed = 0
for (let index = 0; index < urls.length; index += BATCH_SIZE) {
  const batch = urls.slice(index, index + BATCH_SIZE)
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key: KEY, keyLocation, urlList: batch })
    })
    // IndexNow 只返回 200/202 表示受理，其余状态码仅打印，不中断后续批次。
    if (!response.ok) failed += batch.length
    console.log(`批次 ${index / BATCH_SIZE + 1}：${batch.length} 条，响应 ${response.status} ${response.statusText}`)
  } catch (error) {
    failed += batch.length
    console.error(`批次 ${index / BATCH_SIZE + 1}：请求失败 ${error instanceof Error ? error.message : String(error)}`)
  }
}

if (failed) {
  console.error(`IndexNow 推送完成，${failed} 条未被受理`)
  process.exitCode = 1
} else {
  console.log(`IndexNow 推送完成，共 ${urls.length} 条`)
}
