import type { ArticleFilters, BlogPost, RelatedArticle } from '../../../src/types/blog.ts'
import { articleGroups, categoryLabels, postCategory } from '../articleTaxonomy.mjs'
import { normalizeTag, normalizeTags } from './tags.ts'

/**
 * 按标题、摘要、标签和专题检索；空白分隔的关键词必须全部匹配，保留输入顺序。
 * @param posts 当前范围内的文章。
 * @param query 用户输入的关键词，支持标签别名。
 * @returns 匹配文章；不修改原数组。
 */
export function searchArticles(posts: readonly BlogPost[], query = ''): BlogPost[] {
    const keywords = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return posts.filter(post => {
        const category = postCategory(post.url)
        const text = `${post.title} ${post.note} ${post.tags.join(' ')} ${category} ${categoryLabels[category] || ''}`.toLowerCase()
        return keywords.every(keyword => text.includes(keyword) || post.tags.some(tag => tag.toLowerCase() === normalizeTag(keyword).toLowerCase()))
    })
}

/**
 * 从地址参数恢复合法分类和标签，忽略未知分类，保留用户关键词。
 * @param search 地址的查询字符串，可包含开头问号。
 * @returns 可直接用于文章库的筛选状态。
 */
export function parseArticleFilters(search: string): ArticleFilters {
    const params = new URLSearchParams(search)
    const topic = params.get('topic') || ''
    const group = articleGroups.find(item => item.id === params.get('group'))
        || articleGroups.find(item => item.categories.includes(topic))
    return {
        group: group?.id || '',
        category: group?.categories.includes(topic) ? topic : '',
        query: params.get('q') || '',
        tag: normalizeTag(params.get('tag') || ''),
    }
}

/**
 * 更新文章筛选参数，保留不属于文章库的其他参数。
 * @param search 原查询字符串。
 * @param filters 完整筛选状态。
 * @returns 不含开头问号的查询字符串。
 */
export function serializeArticleFilters(search: string, filters: ArticleFilters): string {
    const params = new URLSearchParams(search)
    for (const key of ['group', 'topic', 'q', 'tag']) params.delete(key)
    for (const [key, value] of Object.entries({ group: filters.group, topic: filters.category, q: filters.query.trim(), tag: filters.tag })) {
        if (value) params.set(key, value)
    }
    return params.toString()
}

/**
 * 生成同标签文章的库内链接，不包含部署前缀，由视图统一调用 withBase。
 * @param tag 标签名或已登记的别名。
 * @returns 文章库筛选链接。
 */
export function articleTagLink(tag: string): string {
    const params = new URLSearchParams({ tag: normalizeTag(tag) })
    return `/articles/?${params}`
}

/**
 * 专题首页正文里的文章目录：限定同一专题、排除专题首页，按文件名数字前缀排序与侧栏一致。
 * @param posts 正式文章集合。
 * @param category 专题名（文章 URL 的第二段）。
 * @returns 该专题的文章，按侧栏阅读顺序排列；无匹配时返回空数组。
 */
export function topicArticles(posts: readonly BlogPost[], category: string): BlogPost[] {
    if (!category) return []
    const seen = new Set<string>()
    return posts.filter(post => {
        if (postCategory(post.url) !== category) return false
        if (/\/$|\/(?:README|index)(?:\.html)?$/.test(post.url)) return false
        if (seen.has(post.url)) return false
        seen.add(post.url)
        return true
    }).sort((a, b) => articleFileName(a.url).localeCompare(articleFileName(b.url), 'zh-CN', { numeric: true }))
}

/** 按文件名排序，避免日期先行打乱专题内约定的阅读顺序。 */
function articleFileName(url: string): string {
    return decodeURI(url.split('/').pop() || '')
}

/**
 * 依据共同标签和同一专题推荐文章；排除自身、目录页及重复项，不强行推荐无关内容。
 * @param posts 正式文章集合。
 * @param current 当前文章。
 * @param limit 最多返回数量。
 * @returns 共同标签更多者优先，同分时优先同专题，最后按 URL 稳定排序。
 */
export function relatedArticles(posts: readonly BlogPost[], current: BlogPost, limit = 4): RelatedArticle[] {
    const tags = normalizeTags(current.tags)
    const category = postCategory(current.url)
    const seen = new Set([current.url])
    return posts.filter(post => {
        if (seen.has(post.url) || /\/$|\/(?:README|index)\.html$/.test(post.url)) return false
        seen.add(post.url)
        return true
    }).map(post => ({
        post,
        sharedTags: normalizeTags(post.tags).filter(tag => tags.includes(tag)),
        sameCategory: Boolean(category) && postCategory(post.url) === category,
    })).filter(item => item.sharedTags.length || item.sameCategory)
        .sort((a, b) => b.sharedTags.length - a.sharedTags.length || Number(b.sameCategory) - Number(a.sameCategory) || a.post.url.localeCompare(b.post.url, 'zh-CN', { numeric: true }))
        .slice(0, Math.max(0, limit))
}
