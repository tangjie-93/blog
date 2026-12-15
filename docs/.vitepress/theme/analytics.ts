import { DEPLOY_COST_COMPLETED_PATH } from '../../../src/deployCostTracking.ts'

export const DEFAULT_ANALYTICS_ORIGIN = 'https://jamestang.cn'

/** 直接托管 Pages 项目的主机，接口与页面同源，直接上报到自身。 */
const SAME_ORIGIN_HOSTS = new Set(['jamestang.cn', 'www.jamestang.cn'])

const TRACK_DEDUPE_MS = 1500

export interface AnalyticsLocation {
    hostname: string
    pathname: string
}

/**
 * 解析上报接口的源：Cloudflare 主站同源，其余平台统一发到 Cloudflare。
 * 返回 null 表示当前环境不上报（本地开发）。
 */
export function resolveAnalyticsOrigin(location: AnalyticsLocation, configured?: string): string | null {
    const explicit = (configured ?? '').trim().replace(/\/+$/, '')
    if (explicit) return explicit
    if (SAME_ORIGIN_HOSTS.has(location.hostname) || /(^|\.)pages\.dev$/i.test(location.hostname)) return ''
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname)) return null
    return DEFAULT_ANALYTICS_ORIGIN
}

/** 去掉 GitHub Pages 的 /blog 前缀和 .html 后缀，得到唯一的站内路由路径。 */
export function normalizeTrackPath(pathname: string, base: string): string {
    let path = (pathname.split('#')[0].split('?')[0] || '/')
    const prefix = base && base !== '/' ? base.replace(/\/+$/, '') : ''
    if (prefix && (path === prefix || path.startsWith(`${prefix}/`))) {
        path = path.slice(prefix.length) || '/'
    }
    path = path.replace(/(^|\/)index\.html$/i, '$1').replace(/\.html$/i, '')
    if (!path.startsWith('/')) path = `/${path}`
    return path || '/'
}

/** 统计页与 404 页面自身不参与统计。 */
export function isTrackablePath(path: string): boolean {
    return !path.startsWith('/stats') && !path.startsWith('/404')
}

function visitorId(): string {
    try {
        const key = 'tj-visitor'
        const existing = localStorage.getItem(key)
        if (existing) return existing
        const id = crypto.randomUUID()
        localStorage.setItem(key, id)
        return id
    } catch {
        return ''
    }
}

/**
 * 解析首屏来源，保留新标签页的站内跳转，外站只作为首屏来源。
 * @param referrer 浏览器提供的来源。
 * @param origin 当前站点源。
 * @param base 当前部署的基础路径。
 * @returns 归一化的站内路径、原外站来源或空字符串。
 */
export function resolveEntryReferrer(referrer: string, origin: string, base: string): string {
    if (!referrer) return ''
    const source = new URL(referrer)
    return source.origin === origin ? normalizeTrackPath(source.pathname, base) : referrer
}

let lastPath = ''
let lastSentAt = 0
let previousPath = ''

/**
 * 上报一次浏览，使用浏览器已编码的 URL 让首屏与站内跳转使用同一个统计路径。
 * 首屏与路由回调可能同时触发；同路径 1.5 秒内去重，站内来源优先用上一页而非最初的外部来源。
 */
export function trackPageView(): void {
    if (typeof window === 'undefined' || navigator.webdriver) return

    const origin = resolveAnalyticsOrigin(window.location, import.meta.env.VITE_ANALYTICS_ORIGIN)
    if (origin === null) return

    const path = normalizeTrackPath(window.location.pathname, import.meta.env.BASE_URL)
    if (!isTrackablePath(path)) return

    const now = Date.now()
    if (path === lastPath && now - lastSentAt < TRACK_DEDUPE_MS) return

    const payload = JSON.stringify({
        path,
        url: window.location.href.split('#')[0],
        referrer: previousPath || resolveEntryReferrer(document.referrer, window.location.origin, import.meta.env.BASE_URL),
        visitor: visitorId(),
    })

    void fetch(`${origin}/api/track`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: payload,
        keepalive: true,
        mode: 'cors',
    }).catch(() => undefined)

    lastPath = path
    lastSentAt = now
    previousPath = path
}

/** 上报一次完成计算事件，不上传表单值，也不改变普通页面浏览的去重状态。 */
export function trackDeployCostCompleted(): void {
    if (typeof window === 'undefined' || navigator.webdriver) return
    const origin = resolveAnalyticsOrigin(window.location, import.meta.env.VITE_ANALYTICS_ORIGIN)
    if (origin === null) return

    void fetch(`${origin}/api/track`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ path: DEPLOY_COST_COMPLETED_PATH, visitor: visitorId() }),
        keepalive: true,
        mode: 'cors',
    }).catch(() => undefined)
}
