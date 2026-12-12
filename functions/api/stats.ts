import { empty, json, tokenMatches, type Env } from './_utils'

interface CountRow {
    pv: number
    uv: number
}

interface TrendRow {
    day: string
    pv: number
    uv: number
}

interface PageRow {
    page: string
    pv: number
    uv: number
}

interface ReferrerRow {
    referrer: string
    pv: number
}

interface AffiliateRow {
    page: string
    clicks: number
}

interface VisitRow {
    created_at: number
    page: string
    url: string
    referrer: string
    ip: string
    country: string
    region: string
    city: string
    ua: string
}

interface TotalRow {
    total: number
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

const UV = "COUNT(DISTINCT CASE WHEN visitor <> '' THEN visitor ELSE ip END) AS uv"

export const onRequestOptions = async (): Promise<Response> => empty()

/**
 * 统计查询。汇总数据（PV/UV、趋势、热门页面、来源）对所有人开放；
 * 访问明细含 IP 与地区，只有带正确令牌的请求才返回。
 */
export const onRequestGet = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
    if (!env.ANALYTICS_DB) return json({ error: 'missing_binding' }, 503)

    const url = new URL(request.url)
    const token = request.headers.get('x-analytics-token') ?? url.searchParams.get('token') ?? ''
    const authorized = tokenMatches(token, env.ANALYTICS_TOKEN)
    // 带了令牌却不对时报 401，避免前端以为已解锁明细；没带令牌则按公开统计处理。
    if (token && !authorized) return json({ error: 'unauthorized' }, 401)

    const days = clamp(Number(url.searchParams.get('days')) || 30, 1, 90)
    const limit = clamp(Number(url.searchParams.get('limit')) || 50, 1, 200)
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0)
    const since = new Date((Date.now() + 8 * 3600_000) - (days - 1) * 86400_000).toISOString().slice(0, 10)

    const db = env.ANALYTICS_DB
    // `/go/<slug>` 是外链点击记录，不计入站点 PV/UV，单独按 slug 聚合。
    const statements = [
        db.prepare(`SELECT COUNT(*) AS pv, ${UV} FROM visits WHERE is_bot = 0 AND page NOT LIKE '/go/%'`),
        db.prepare(`SELECT day, COUNT(*) AS pv, ${UV} FROM visits WHERE is_bot = 0 AND page NOT LIKE '/go/%' AND day >= ? GROUP BY day ORDER BY day`).bind(since),
        db.prepare(`SELECT page, COUNT(*) AS pv, ${UV} FROM visits WHERE is_bot = 0 AND day >= ? GROUP BY page ORDER BY pv DESC, page ASC LIMIT 20`).bind(since),
        db.prepare(`SELECT referrer, COUNT(*) AS pv FROM visits WHERE is_bot = 0 AND day >= ? GROUP BY referrer ORDER BY pv DESC LIMIT 12`).bind(since),
        db.prepare(`SELECT page, COUNT(*) AS clicks FROM visits WHERE is_bot = 0 AND page LIKE '/go/%' AND day >= ? GROUP BY page ORDER BY clicks DESC`).bind(since),
    ]
    if (authorized) {
        statements.push(
            db.prepare(`SELECT created_at, page, url, referrer, ip, country, region, city, ua FROM visits WHERE is_bot = 0 ORDER BY id DESC LIMIT ? OFFSET ?`).bind(limit, offset),
            db.prepare('SELECT COUNT(*) AS total FROM visits WHERE is_bot = 0'),
        )
    }

    const [total, trend, pages, referrers, affiliate, visits, count] = await db.batch(statements)

    const totalRow = (total.results?.[0] ?? { pv: 0, uv: 0 }) as CountRow
    const today = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10)
    const todayTrend = (trend.results ?? []).find(row => (row as TrendRow).day === today) as TrendRow | undefined

    return json({
        generatedAt: Date.now(),
        timezone: 'Asia/Shanghai',
        days,
        since,
        authorized,
        today: { day: today, pv: todayTrend?.pv ?? 0, uv: todayTrend?.uv ?? 0 },
        total: { pv: totalRow.pv, uv: totalRow.uv },
        trend: trend.results ?? [],
        pages: pages.results ?? [],
        referrers: referrers.results ?? [],
        affiliate: (affiliate?.results ?? []).map(row => {
            const item = row as AffiliateRow
            return { slug: item.page.replace('/go/', ''), clicks: item.clicks }
        }),
        visits: authorized ? {
            total: ((count?.results?.[0] ?? { total: 0 }) as TotalRow).total,
            limit,
            offset,
            rows: (visits?.results ?? []) as VisitRow[],
        } : null,
    }, 200, { 'cache-control': 'no-store' })
}
