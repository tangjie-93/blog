interface Counts { pv: number; uv: number }
export interface TrendDay extends Counts { day: string }
interface PageRow extends Counts { page: string }
interface ReferrerRow { referrer: string; pv: number }
interface AffiliateRow { slug: string; clicks: number }

export interface VisitRow {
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

export interface RagReadingRow { sourcePv: number; nextPv: number }
interface RagReadingStep extends RagReadingRow { from: string; to: string }

export interface StatsResponse {
    generatedAt: number
    days: number
    authorized: boolean
    today: Counts & { day: string }
    total: Counts
    trend: TrendDay[]
    pages: PageRow[]
    referrers: ReferrerRow[]
    affiliate?: AffiliateRow[]
    deployCost?: { visits: Counts; calculations: number }
    ragReading?: { since: string; steps: RagReadingStep[] }
    visits: { total: number; limit: number; offset: number; rows: VisitRow[] } | null
}
