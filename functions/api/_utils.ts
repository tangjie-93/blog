export interface Env {
    ANALYTICS_DB?: D1Database
    ANALYTICS_TOKEN?: string
}

interface D1Result<T = Record<string, unknown>> {
    results?: T[]
}

interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement
    all<T = Record<string, unknown>>(): Promise<D1Result<T>>
    run(): Promise<unknown>
}

export interface D1Database {
    prepare(query: string): D1PreparedStatement
    batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>
}

export interface CfProperties {
    country?: string
    region?: string
    city?: string
}

const CORS_HEADERS = {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers': 'content-type, x-analytics-token',
    'access-control-max-age': '86400',
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'content-type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...headers },
    })
}

export function empty(status = 204): Response {
    return new Response(null, { status, headers: CORS_HEADERS })
}

export function clean(value: unknown, max: number): string {
    return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/**
 * 统一统计路径：去掉 GitHub Pages 的 /blog 前缀、index.html 与 .html 后缀。
 * 同一篇文章只保留一个 key，避免统计里出现 .html 与无后缀两条记录。
 */
export function normalizePagePath(value: unknown): string {
    let path = clean(value, 240).split('#')[0].split('?')[0].trim()
    if (!path.startsWith('/')) return ''
    if (path === '/blog' || path.startsWith('/blog/')) path = path.slice(5) || '/'
    path = path.replace(/(^|\/)index\.html$/i, '$1').replace(/\.html$/i, '')
    return path || '/'
}

/** 统计按东八区切日，避免凌晨前后的数据串到前一天。 */
export function dayKey(timestamp: number): string {
    return new Date(timestamp + 8 * 3600_000).toISOString().slice(0, 10)
}

const BOT_PATTERN = /bot|crawler|spider|slurp|curl|wget|python-requests|headless|lighthouse|preview/i

export function looksLikeBot(userAgent: string): boolean {
    if (!userAgent.trim()) return true
    return BOT_PATTERN.test(userAgent)
}

export function clientIp(request: Request): string {
    const direct = request.headers.get('cf-connecting-ip')
    if (direct) return direct
    const forwarded = request.headers.get('x-forwarded-for')
    return forwarded ? forwarded.split(',')[0].trim() : ''
}

export function cfProperties(request: Request): CfProperties {
    return (request as Request & { cf?: CfProperties }).cf ?? {}
}

/** 常量时间比较，避免通过响应耗时猜测令牌。 */
export function tokenMatches(actual: string, expected: string | undefined): boolean {
    if (!expected || actual.length !== expected.length) return false
    let diff = 0
    for (let index = 0; index < actual.length; index += 1) {
        diff |= actual.charCodeAt(index) ^ expected.charCodeAt(index)
    }
    return diff === 0
}
