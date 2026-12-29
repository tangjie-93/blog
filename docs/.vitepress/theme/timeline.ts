import type { BlogPost } from '../../../src/types/blog.ts'
import { isTopicIndex } from '../articleTaxonomy.mjs'

export interface TimelineMonth {
    /** 1 - 12。 */
    month: number
    posts: BlogPost[]
}
export interface TimelineYear {
    year: number
    count: number
    months: TimelineMonth[]
}

/** 只归档正式文章，按年份、月份倒序排列，供时间线列表与三维星轨共用。 */
export function createTimeline(posts: readonly BlogPost[]): TimelineYear[] {
    const years = new Map<number, Map<number, BlogPost[]>>()
    for (const post of posts) {
        if (isTopicIndex(post.url)) continue
        const matched = /^(\d{4})-(\d{2})-\d{2}/u.exec(post.date)
        if (!matched) continue
        const year = Number(matched[1])
        const month = Number(matched[2])
        if (!years.has(year)) years.set(year, new Map())
        const months = years.get(year)!
        if (!months.has(month)) months.set(month, [])
        months.get(month)!.push(post)
    }
    return [...years.entries()]
        .sort(([a], [b]) => b - a)
        .map(([year, months]) => ({
            year,
            count: [...months.values()].reduce((total, list) => total + list.length, 0),
            months: [...months.entries()]
                .sort(([a], [b]) => b - a)
                .map(([month, list]) => ({ month, posts: list })),
        }))
}
