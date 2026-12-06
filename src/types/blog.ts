export interface BlogPost {
    url: string
    title: string
    /** 文章创建日期（北京时间），用于归档。 */
    date: string
    createdYear?: number
    dateTime?: string
    dateSource?: 'frontmatter' | 'git'
    updated?: string
    updatedTime?: string
    updatedSource?: 'frontmatter' | 'git' | 'creation'
    tags: string[]
    type: string
    note: string
}

export interface BlogSourcePost {
    url: string
    src?: string
    gitDates?: {
        first: string
        byDay: Record<string, string>
        updated?: string
    }
    frontmatter: Record<string, unknown>
}

export interface BlogListProps {
    title?: string
    tag?: string
    type?: string
    query?: string
    group?: string
    category?: string
    /** 铺满一屏：按容器可用空间计算每页数量，由调用页负责提供固定高度。 */
    fitScreen?: boolean
    /** 设为 0 时，窄屏也保持整屏分页。 */
    fitMinViewportWidth?: number
}

/** 文章库中可通过地址恢复的筛选条件。 */
export interface ArticleFilters {
    group: string
    category: string
    query: string
    tag: string
}

/** 有明确关联依据的推荐文章。 */
export interface RelatedArticle {
    post: BlogPost
    sharedTags: string[]
    sameCategory: boolean
}

export interface ArticleConnectionsProps {
    post: BlogPost
}

export type ArticleViewMode = 'cards' | 'list'

export interface CommentSettings {
    serverURL: string
}
