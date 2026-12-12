export const DEFAULT_ANALYTICS_ORIGIN = 'https://tangjie-blog.pages.dev'

/** 直接托管 Pages 项目的主机，接口与页面同源，直接上报到自身。 */
const SAME_ORIGIN_HOSTS = new Set(['blog.tangjie.me'])

const isSameOriginHost = (hostname: string): boolean =>
    SAME_ORIGIN_HOSTS.has(hostname) || /(^|\.)pages\.dev$/i.test(hostname)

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
    if (isSameOriginHost(location.hostname)) return ''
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

let lastPath = ''
let lastSentAt = 0
let previousPath = ''

/**
 * 上报一次浏览。VitePress 是 SPA，路由切换时由 index.ts 调用；
 * 首次进入也会调用一次，用同路径 1.5s 去重避免重复计数。
 */
export function trackPageView(routePath?: string): void {
    if (typeof window === 'undefined' || navigator.webdriver) return

    const origin = resolveAnalyticsOrigin(window.location, import.meta.env.VITE_ANALYTICS_ORIGIN)
    if (origin === null) return

    const path = routePath
        ? normalizeTrackPath(routePath, '')
        : normalizeTrackPath(window.location.pathname, import.meta.env.BASE_URL)
    if (!isTrackablePath(path)) return

    const now = Date.now()
    if (path === lastPath && now - lastSentAt < TRACK_DEDUPE_MS) return

    const externalReferrer = document.referrer && !document.referrer.startsWith(window.location.origin)
        ? document.referrer
        : previousPath

    const payload = JSON.stringify({
        path,
        url: window.location.href.split('#')[0],
        referrer: externalReferrer,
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
