<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { resolveAnalyticsOrigin, DEFAULT_ANALYTICS_ORIGIN } from '../analytics'

interface Counts { pv: number; uv: number }
interface TrendDay extends Counts { day: string }
interface PageRow extends Counts { page: string }
interface ReferrerRow { referrer: string; pv: number }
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
interface StatsResponse {
    generatedAt: number
    days: number
    today: Counts & { day: string }
    total: Counts
    trend: TrendDay[]
    pages: PageRow[]
    referrers: ReferrerRow[]
    visits: { total: number; limit: number; offset: number; rows: VisitRow[] }
}

const TOKEN_KEY = 'tj-analytics-token'
const PAGE_SIZE = 50

const token = ref('')
const loading = ref(false)
const error = ref('')
const data = ref<StatsResponse | null>(null)
const days = ref(30)
const offset = ref(0)
const apiOrigin = ref<string | null>('')

const endpoint = computed(() => apiOrigin.value === null
    ? `${DEFAULT_ANALYTICS_ORIGIN}/api/stats`
    : `${apiOrigin.value}/api/stats`)

const titleMap = new Map(posts.map(post => [post.url, post.title]))

function pageTitle(path: string): string {
    return titleMap.get(path) ?? path
}

const timeFormat = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
})
const shortDay = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' })

function formatTime(timestamp: number): string {
    return timeFormat.format(new Date(timestamp))
}

function formatDay(day: string): string {
    return shortDay.format(new Date(`${day}T00:00:00+08:00`))
}

function referrerLabel(referrer: string): string {
    if (!referrer) return '直接访问'
    if (referrer.startsWith('/')) return `站内 · ${referrer}`
    try {
        const url = new URL(referrer)
        return `${url.hostname}${url.pathname === '/' ? '' : url.pathname}`
    } catch {
        return referrer
    }
}

function place(row: VisitRow): string {
    return [row.country, row.region, row.city].filter(Boolean).join(' · ') || '—'
}

const trendMax = computed(() => Math.max(1, ...(data.value?.trend.map(day => day.pv) ?? [1])))

const trendSeries = computed(() => {
    const stats = data.value
    if (!stats) return []
    const map = new Map(stats.trend.map(day => [day.day, day]))
    const end = new Date(`${stats.today.day}T00:00:00Z`).getTime()
    const series: TrendDay[] = []
    for (let index = stats.days - 1; index >= 0; index -= 1) {
        const day = new Date(end - index * 86400_000).toISOString().slice(0, 10)
        const record = map.get(day)
        series.push({ day, pv: record?.pv ?? 0, uv: record?.uv ?? 0 })
    }
    return series
})

const pageMax = computed(() => Math.max(1, data.value?.pages[0]?.pv ?? 1))

const weekPv = computed(() => trendSeries.value.slice(-7).reduce((sum, day) => sum + day.pv, 0))

const pageCount = computed(() => data.value ? Math.max(1, Math.ceil(data.value.visits.total / PAGE_SIZE)) : 1)
const pageIndex = computed(() => data.value ? Math.floor(data.value.visits.offset / PAGE_SIZE) : 0)

async function load(nextOffset = offset.value): Promise<void> {
    // 本地开发时默认查询线上 Cloudflare 接口，便于随时查看真实数据。
    const origin = apiOrigin.value ?? DEFAULT_ANALYTICS_ORIGIN
    loading.value = true
    error.value = ''
    try {
        const response = await fetch(`${origin}/api/stats?days=${days.value}&limit=${PAGE_SIZE}&offset=${nextOffset}`, {
            headers: { 'x-analytics-token': token.value },
        })
        if (response.status === 401) {
            data.value = null
            error.value = '访问令牌不正确。'
            return
        }
        if (!response.ok) {
            const detail = await response.json().catch(() => ({}))
            error.value = detail.error === 'missing_binding'
                ? '统计接口尚未绑定 D1 数据库（ANALYTICS_DB）。'
                : detail.error === 'missing_token'
                    ? 'Cloudflare 尚未配置 ANALYTICS_TOKEN。'
                    : `请求失败（HTTP ${response.status}）。`
            return
        }
        data.value = await response.json() as StatsResponse
        offset.value = nextOffset
        try { sessionStorage.setItem(TOKEN_KEY, token.value) } catch { /* 忽略隐私模式下的存储失败 */ }
    } catch {
        error.value = `无法连接统计接口：${endpoint.value}`
    } finally {
        loading.value = false
    }
}

function changeDays(): void {
    if (data.value) void load(0)
}

function resetToken(): void {
    try { sessionStorage.removeItem(TOKEN_KEY) } catch { /* 忽略 */ }
    token.value = ''
    data.value = null
    error.value = ''
}

onMounted(() => {
    apiOrigin.value = resolveAnalyticsOrigin(window.location, import.meta.env.VITE_ANALYTICS_ORIGIN)
    try {
        const saved = sessionStorage.getItem(TOKEN_KEY)
        if (saved) {
            token.value = saved
            void load(0)
        }
    } catch { /* 忽略 */ }
})
</script>

<template>
    <main class="visit-stats">
        <header class="visit-stats__head">
            <p class="visit-stats__kicker">ANALYTICS / PRIVATE</p>
            <h1>访问统计</h1>
            <p class="visit-stats__intro">记录每一次访问的页面、来源、IP 与时间，数据只保存在你的 Cloudflare D1。</p>
        </header>

        <form v-if="!data" class="visit-stats__token" @submit.prevent="load(0)">
            <label>
                <span>访问令牌</span>
                <input v-model="token" type="password" autocomplete="current-password" placeholder="ANALYTICS_TOKEN">
            </label>
            <button type="submit" :disabled="loading || !token.trim()">{{ loading ? '查询中…' : '查看统计' }}</button>
            <p class="visit-stats__hint">令牌仅保存在当前浏览器会话，接口地址：<code>{{ endpoint }}</code></p>
        </form>

        <p v-if="error" class="visit-stats__error">{{ error }}</p>

        <template v-if="data">
            <section class="visit-stats__bar">
                <div class="visit-stats__range">
                    <button v-for="option in [7, 30, 90]" :key="option" type="button" :class="{ 'is-active': days === option }" @click="days = option; changeDays()">{{ option }} 天</button>
                </div>
                <div class="visit-stats__actions">
                    <button type="button" :disabled="loading" @click="load()">{{ loading ? '刷新中…' : '刷新' }}</button>
                    <button type="button" @click="resetToken">更换令牌</button>
                </div>
            </section>

            <section class="visit-stats__kpis">
                <article>
                    <span>今日浏览量</span>
                    <strong>{{ data.today.pv }}</strong>
                    <small>{{ data.today.day }} · 访客 {{ data.today.uv }}</small>
                </article>
                <article>
                    <span>近 7 天浏览量</span>
                    <strong>{{ weekPv }}</strong>
                    <small>按东八区自然日</small>
                </article>
                <article>
                    <span>累计浏览量</span>
                    <strong>{{ data.total.pv }}</strong>
                    <small>累计访客 {{ data.total.uv }}</small>
                </article>
                <article>
                    <span>累计访客</span>
                    <strong>{{ data.total.uv }}</strong>
                    <small>机器人访问已排除</small>
                </article>
            </section>

            <section class="visit-stats__panel">
                <header>
                    <h2>最近 {{ data.days }} 天</h2>
                    <p>柱高为每日浏览量</p>
                </header>
                <div class="visit-stats__trend" role="img" aria-label="每日浏览量趋势">
                    <div v-for="(day, index) in trendSeries" :key="day.day" class="visit-stats__trend-item" :title="`${day.day} · PV ${day.pv} · UV ${day.uv}`">
                        <span class="visit-stats__trend-bar" :style="{ height: `${Math.max(3, Math.round(day.pv / trendMax * 100))}%` }" :class="{ 'is-empty': day.pv === 0 }" />
                        <em v-if="index % Math.ceil(trendSeries.length / 6) === 0">{{ formatDay(day.day) }}</em>
                    </div>
                </div>
            </section>

            <div class="visit-stats__grid">
                <section class="visit-stats__panel">
                    <header><h2>热门页面</h2><p>近 {{ data.days }} 天</p></header>
                    <ol class="visit-stats__pages">
                        <li v-for="page in data.pages.slice(0, 10)" :key="page.page">
                            <a :href="withBase(page.page)" :title="page.page">
                                <span>{{ pageTitle(page.page) }}</span>
                                <em>{{ page.pv }} PV · {{ page.uv }} UV</em>
                                <i :style="{ width: `${Math.max(4, Math.round(page.pv / pageMax * 100))}%` }" />
                            </a>
                        </li>
                        <li v-if="!data.pages.length" class="is-empty">这个时间段还没有访问。</li>
                    </ol>
                </section>

                <section class="visit-stats__panel">
                    <header><h2>访问来源</h2><p>近 {{ data.days }} 天</p></header>
                    <ol class="visit-stats__referrers">
                        <li v-for="item in data.referrers" :key="item.referrer || 'direct'">
                            <span>{{ referrerLabel(item.referrer) }}</span>
                            <em>{{ item.pv }}</em>
                        </li>
                        <li v-if="!data.referrers.length" class="is-empty">暂无来源数据。</li>
                    </ol>
                </section>
            </div>

            <section class="visit-stats__panel">
                <header>
                    <h2>访问明细</h2>
                    <p>{{ data.visits.total }} 条 · 第 {{ pageIndex + 1 }} / {{ pageCount }} 页</p>
                </header>
                <div class="visit-stats__table-wrap">
                    <table>
                        <thead><tr><th>时间</th><th>页面</th><th>IP</th><th>地区</th><th>来源</th></tr></thead>
                        <tbody>
                            <tr v-for="row in data.visits.rows" :key="`${row.created_at}-${row.ip}-${row.page}`">
                                <td class="visit-stats__time">{{ formatTime(row.created_at) }}</td>
                                <td>
                                    <a :href="withBase(row.page)" :title="row.url">{{ pageTitle(row.page) }}</a>
                                </td>
                                <td class="visit-stats__ip">{{ row.ip || '—' }}</td>
                                <td>{{ place(row) }}</td>
                                <td class="visit-stats__ref" :title="row.referrer">{{ referrerLabel(row.referrer) }}</td>
                            </tr>
                            <tr v-if="!data.visits.rows.length"><td colspan="5" class="is-empty">暂无访问记录。</td></tr>
                        </tbody>
                    </table>
                </div>
                <div class="visit-stats__pager">
                    <button type="button" :disabled="pageIndex <= 0 || loading" @click="load(offset - PAGE_SIZE)">上一页</button>
                    <button type="button" :disabled="pageIndex + 1 >= pageCount || loading" @click="load(offset + PAGE_SIZE)">下一页</button>
                </div>
            </section>
        </template>
    </main>
</template>

<style scoped>
.visit-stats {
    width: 100%;
    max-width: var(--blog-page-max-width);
    margin-inline: auto;
    padding: 32px var(--blog-page-gutter, 24px) 64px;
}
.visit-stats__head { border-bottom: 1px solid var(--blog-border); padding-bottom: 18px; }
.visit-stats__kicker {
    margin: 0 0 8px;
    font: 11px/1.4 var(--vp-font-family-mono);
    letter-spacing: 2px;
    color: var(--vp-c-brand-1);
}
.visit-stats__head h1 { margin: 0 0 8px; font-size: clamp(28px, 3vw, 36px); letter-spacing: -1px; }
.visit-stats__intro { margin: 0; color: var(--vp-c-text-2); font-size: 14px; }
.visit-stats__token {
    margin-top: 24px;
    padding: 20px;
    border: 1px solid var(--blog-border);
    border-radius: 12px;
    background: var(--vp-c-bg-soft);
    display: grid;
    gap: 12px;
    max-width: 520px;
}
.visit-stats__token label { display: grid; gap: 6px; font-size: 13px; color: var(--vp-c-text-2); }
.visit-stats__token input {
    height: 40px;
    padding: 0 12px;
    border: 1px solid var(--blog-border);
    border-radius: 8px;
    background: var(--vp-c-bg);
    color: var(--vp-c-text-1);
    font: 13px/1 var(--vp-font-family-mono);
}
.visit-stats__token button,
.visit-stats__bar button,
.visit-stats__pager button {
    height: 34px;
    padding: 0 14px;
    border: 1px solid var(--blog-border);
    border-radius: 8px;
    background: var(--vp-c-bg);
    color: var(--vp-c-text-1);
    font-size: 13px;
    cursor: pointer;
    transition: border-color .2s, color .2s;
}
.visit-stats__token button { width: fit-content; background: var(--vp-c-brand-1); border-color: var(--vp-c-brand-1); color: #fff; }
.visit-stats__token button:disabled,
.visit-stats__pager button:disabled { opacity: .45; cursor: not-allowed; }
.visit-stats__hint { margin: 0; font-size: 12px; color: var(--vp-c-text-3); }
.visit-stats__hint code { font-size: 11px; }
.visit-stats__error { margin: 18px 0 0; padding: 10px 12px; border-radius: 8px; background: #ef444412; color: #ef4444; font-size: 13px; }
.visit-stats__bar { margin-top: 24px; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.visit-stats__range, .visit-stats__actions { display: flex; gap: 8px; }
.visit-stats__range button.is-active { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); background: color-mix(in srgb, var(--vp-c-brand-1) 10%, transparent); }
.visit-stats__kpis { margin-top: 18px; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.visit-stats__kpis article {
    padding: 16px;
    border: 1px solid var(--blog-border);
    border-radius: 12px;
    background: var(--vp-c-bg-soft);
    display: grid;
    gap: 4px;
}
.visit-stats__kpis span { font-size: 12px; color: var(--vp-c-text-3); }
.visit-stats__kpis strong { font: 28px/1.1 var(--vp-font-family-mono); letter-spacing: -1px; }
.visit-stats__kpis small { font-size: 11px; color: var(--vp-c-text-3); }
.visit-stats__panel {
    margin-top: 16px;
    padding: 18px;
    border: 1px solid var(--blog-border);
    border-radius: 12px;
    background: var(--vp-c-bg-soft);
}
.visit-stats__panel > header { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.visit-stats__panel h2 { margin: 0; font-size: 15px; }
.visit-stats__panel header p { margin: 0; font-size: 11px; color: var(--vp-c-text-3); }
.visit-stats__trend { display: flex; align-items: flex-end; gap: 4px; height: 150px; padding-top: 8px; }
.visit-stats__trend-item { position: relative; flex: 1; height: 100%; display: flex; align-items: flex-end; }
.visit-stats__trend-bar { width: 100%; border-radius: 3px 3px 1px 1px; background: linear-gradient(var(--vp-c-brand-1), color-mix(in srgb, var(--vp-c-brand-1) 35%, transparent)); }
.visit-stats__trend-bar.is-empty { background: var(--blog-border); }
.visit-stats__trend-item em {
    position: absolute;
    bottom: -18px;
    left: 0;
    font: 10px/1 var(--vp-font-family-mono);
    color: var(--vp-c-text-3);
    white-space: nowrap;
}
.visit-stats__trend { margin-bottom: 22px; }
.visit-stats__grid { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 16px; }
.visit-stats__pages, .visit-stats__referrers { margin: 0; padding: 0; list-style: none; display: grid; gap: 2px; }
.visit-stats__pages a {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 4px 12px;
    padding: 8px 0;
    border-bottom: 1px solid var(--blog-border);
    color: inherit;
    text-decoration: none;
    overflow: hidden;
}
.visit-stats__pages a:hover span { color: var(--vp-c-brand-1); }
.visit-stats__pages span { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.visit-stats__pages em { font: 11px/1.6 var(--vp-font-family-mono); color: var(--vp-c-text-3); font-style: normal; }
.visit-stats__pages i { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--vp-c-brand-1); opacity: .35; }
.visit-stats__referrers li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--blog-border); font-size: 13px; }
.visit-stats__referrers span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.visit-stats__referrers em { font: 12px/1.5 var(--vp-font-family-mono); color: var(--vp-c-text-3); font-style: normal; }
.visit-stats__table-wrap { overflow-x: auto; }
.visit-stats__table-wrap table { width: 100%; border-collapse: collapse; font-size: 12px; }
.visit-stats__table-wrap th {
    text-align: left;
    padding: 8px 10px;
    border-bottom: 1px solid var(--blog-border);
    font: 11px/1.4 var(--vp-font-family-mono);
    letter-spacing: 1px;
    color: var(--vp-c-text-3);
    white-space: nowrap;
}
.visit-stats__table-wrap td { padding: 9px 10px; border-bottom: 1px solid var(--blog-border); vertical-align: top; }
.visit-stats__table-wrap a { color: inherit; text-decoration: none; }
.visit-stats__table-wrap a:hover { color: var(--vp-c-brand-1); }
.visit-stats__time, .visit-stats__ip { font-family: var(--vp-font-family-mono); white-space: nowrap; }
.visit-stats__ref { max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--vp-c-text-2); }
.visit-stats__pager { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
.is-empty { color: var(--vp-c-text-3); text-align: center; padding: 12px 0; }
@media (max-width: 767px) {
    .visit-stats__kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .visit-stats__grid { grid-template-columns: minmax(0, 1fr); }
}
</style>
