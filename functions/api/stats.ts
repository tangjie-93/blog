import { dayKey, empty, json, tokenMatches, type Env } from './_utils'
import { DEPLOY_COST_COMPLETED_PATH, DEPLOY_COST_PAGE } from '../../src/deployCostTracking.ts'
import { RAG_READING_PATH } from '../../src/ragReadingPath.ts'
import type { RagReadingRow } from '../../src/types/visitStats.ts'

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

    const days = clamp(Math.trunc(Number(url.searchParams.get('days'))) || 30, 1, 90)
    const limit = clamp(Number(url.searchParams.get('limit')) || 50, 1, 200)
    const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0)
    const now = Date.now()
    const today = dayKey(now)
    const since = dayKey(now - (days - 1) * 86400_000)
    const readingSince = dayKey(now - days * 86400_000)

    const db = env.ANALYTICS_DB
    // 浏览、外链点击和计算事件是不同指标，不能相互抬高分母或分子。
    const pageViews = "is_bot = 0 AND page NOT LIKE '/go/%' AND page NOT LIKE '/events/%'"
    const statements = [
        db.prepare(`SELECT COUNT(*) AS pv, ${UV} FROM visits WHERE ${pageViews}`),
        db.prepare(`SELECT day, COUNT(*) AS pv, ${UV} FROM visits WHERE ${pageViews} AND day >= ? GROUP BY day ORDER BY day`).bind(since),
        db.prepare(`SELECT page, COUNT(*) AS pv, ${UV} FROM visits WHERE ${pageViews} AND day >= ? GROUP BY page ORDER BY pv DESC, page ASC LIMIT 20`).bind(since),
        db.prepare(`SELECT referrer, COUNT(*) AS pv FROM visits WHERE ${pageViews} AND day >= ? GROUP BY referrer ORDER BY pv DESC LIMIT 12`).bind(since),
        db.prepare(`SELECT page, COUNT(*) AS clicks FROM visits WHERE is_bot = 0 AND page LIKE '/go/%' AND day >= ? GROUP BY page ORDER BY clicks DESC`).bind(since),
        db.prepare(`SELECT COUNT(*) AS total FROM visits WHERE is_bot = 0 AND page = ? AND day >= ?`).bind(DEPLOY_COST_COMPLETED_PATH, since),
        db.prepare(`SELECT COUNT(*) AS pv, ${UV} FROM visits WHERE ${pageViews} AND page IN (?, ?) AND day >= ?`).bind(DEPLOY_COST_PAGE, DEPLOY_COST_PAGE.slice(0, -1), since),
        ...RAG_READING_PATH.slice(0, -1).map(({ path }, index) => {
            const next = RAG_READING_PATH[index + 1].path
            const encoded = encodeURI(path)
            return db.prepare(`SELECT
                COUNT(CASE WHEN page IN (?, ?) THEN 1 END) AS sourcePv,
                COUNT(CASE WHEN page IN (?, ?) AND referrer IN (?, ?, ?, ?, ?, ?) THEN 1 END) AS nextPv
                FROM visits WHERE ${pageViews} AND day >= ? AND day < ? AND page IN (?, ?, ?, ?)`)
                .bind(path, encoded, next, encodeURI(next), path, encoded,
                    `/blog${path}`, `/blog${encoded}`, `/blog${path}.html`, `/blog${encoded}.html`,
                    readingSince, today, path, encoded, next, encodeURI(next))
        }),
    ]
    if (authorized) {
        statements.push(
            db.prepare(`SELECT created_at, page, url, referrer, ip, country, region, city, ua FROM visits WHERE is_bot = 0 ORDER BY id DESC LIMIT ? OFFSET ?`).bind(limit, offset),
            db.prepare('SELECT COUNT(*) AS total FROM visits WHERE is_bot = 0'),
        )
    }

    // 各条 SQL 的返回列不同，按各自的投影读取，而不是假定整批为同一种结构。
    const [total, trend, pages, referrers, affiliate, calculations, calculatorVisits, firstStep, secondStep, visits, count] = await db.batch<unknown>(statements)

    const totalRow = (total.results?.[0] ?? { pv: 0, uv: 0 }) as CountRow
    const todayTrend = (trend.results ?? []).find(row => (row as TrendRow).day === today) as TrendRow | undefined

    return json({
        generatedAt: now,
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
        deployCost: {
            visits: (calculatorVisits.results?.[0] as CountRow | undefined) ?? { pv: 0, uv: 0 },
            calculations: (calculations.results?.[0] as TotalRow | undefined)?.total ?? 0,
        },
        ragReading: {
            since: readingSince,
            steps: [firstStep, secondStep].map((step, index) => ({
                from: RAG_READING_PATH[index].title,
                to: RAG_READING_PATH[index + 1].title,
                ...((step.results?.[0] as RagReadingRow | undefined) ?? { sourcePv: 0, nextPv: 0 }),
            })),
        },
        visits: authorized ? {
            total: ((count?.results?.[0] ?? { total: 0 }) as TotalRow).total,
            limit,
            offset,
            rows: (visits?.results ?? []) as VisitRow[],
        } : null,
    }, 200, { 'cache-control': 'no-store' })
}
