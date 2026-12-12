import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'

/**
 * 迁移后的文章与历史路径。
 * `stub` 表示该历史路径保留 GitHub Pages 兜底页（Pages 没有服务端重定向）；
 * 没有 `stub` 的路径只靠 `_redirects` 的 301 处理。
 */
const moved = [
  {
    article: 'docs/articles/框架与工程/git/README.md',
    legacy: '/articles/其他/index.html',
    target: '/articles/git/',
    stub: '/articles/git/',
  },
  {
    article: 'docs/articles/独立开发与出海/going-global/01-AI出海副业从0到1实战指南.md',
    legacy: '/articles/ai/16-AI出海副业从0到1实战指南.html',
    target: '/articles/going-global/01-AI出海副业从0到1实战指南',
  },
  {
    article: 'docs/articles/语言与标准/javascript/正则表达式总结.md',
    legacy: '/articles/其他/正则表达式总结.html',
    target: '/articles/javascript/正则表达式总结',
    stub: '/articles/javascript/正则表达式总结.html',
  },
  {
    article: 'docs/articles/图形与交互/webgl/canvas基础api总结.md',
    legacy: '/articles/其他/canvas基础api总结.html',
    target: '/articles/webgl/canvas基础api总结',
    stub: '/articles/webgl/canvas基础api总结.html',
  },
  {
    article: 'docs/articles/后端/linux/docker学习总结.md',
    legacy: '/articles/其他/docker学习总结.html',
    target: '/articles/linux/docker学习总结',
    stub: '/articles/linux/docker学习总结.html',
  },
  {
    article: 'docs/articles/后端/linux/nginx.md',
    legacy: '/articles/其他/nginx.html',
    target: '/articles/linux/nginx',
    stub: '/articles/linux/nginx.html',
  },
  {
    article: 'docs/articles/语言与标准/http/Protobuf在vue中的使用.md',
    legacy: '/articles/其他/Protobuf在vue中的使用.html',
    target: '/articles/http/Protobuf在vue中的使用',
    stub: '/articles/http/Protobuf在vue中的使用.html',
  },
  {
    article: 'docs/articles/框架与工程/webpack/性能优化总结.md',
    legacy: '/articles/其他/性能优化总结.html',
    target: '/articles/webpack/性能优化总结',
    stub: '/articles/webpack/性能优化总结.html',
  },
]

const redirects = readFileSync('docs/public/_redirects', 'utf8')
const rules = new Map(
  redirects
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('#'))
    .map(line => {
      const [from, to, code] = line.split(/\s+/)
      return [from, { to, code }]
    }),
)

test('every migrated path returns a real 301 with the current address', () => {
  for (const { article, legacy, target } of moved) {
    assert.equal(existsSync(article), true, `${article} should exist`)
    const rule = rules.get(encodeURI(legacy))
    assert.ok(rule, `_redirects 缺少 ${legacy} 的规则`)
    assert.equal(rule.code, '301', `${legacy} 应返回 301`)
    assert.equal(rule.to, encodeURI(target), `${legacy} 的跳转目标不对`)
  }
  assert.equal(rules.get('/articles/%E5%85%B6%E4%BB%96/').to, '/articles/git/')
})

test('其他分类保留 GitHub Pages 兜底页，其余历史路径只靠 301', () => {
  for (const { legacy, stub } of moved) {
    const file = `docs/public${legacy}`
    if (!stub) {
      assert.equal(existsSync(file), false, `${legacy} 的存根应已删除，只保留 301`)
      continue
    }
    const html = readFileSync(file, 'utf8')
    assert.match(html, /name="robots" content="noindex,follow"/, `${legacy} 的兜底页必须 noindex`)
    assert.ok(html.includes(`href="${stub}"`), `${legacy} 的兜底页应指向 ${stub}`)
    const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
    for (const base of ['', '/blog']) {
      let destination
      runInNewContext(script, { location: { pathname: base + legacy, replace: value => { destination = value } } })
      assert.equal(destination, base + stub, `${legacy} 在 ${base || '根路径'} 下应跳到 ${stub}`)
    }
  }
  // langchain 与 AI 出海那批已删除，仓库里不应再出现它们的存根。
  assert.equal(existsSync('docs/public/articles/langchain'), false)
  assert.equal(existsSync('docs/public/articles/ai'), false)
})

test('overseas guide old URLs redirect to the new category at root and blog base', () => {
  const oldSlug = '16-AI出海副业从0到1实战指南'
  const newSlug = '01-AI出海副业从0到1实战指南'
  assert.equal(existsSync(`docs/articles/人工智能/ai/${oldSlug}.md`), false)
  const rule = rules.get(encodeURI(`/articles/ai/${oldSlug}.html`))
  assert.ok(rule, '旧地址应有 301 规则')
  assert.equal(rule.code, '301')
  assert.equal(rule.to, encodeURI(`/articles/going-global/${newSlug}`))
  // GitHub Pages 的 /blog 前缀由通配规则剥掉后再命中上面的具体规则。
  assert.equal(rules.get('/blog/*').to, '/:splat')
  assert.equal(rules.get('/blog/*').code, '301')
})
