import { cfProperties, clean, clientIp, dayKey, empty, json, looksLikeBot, normalizePagePath, type Env } from './_utils'

interface TrackBody {
    path?: unknown
    url?: unknown
    referrer?: unknown
    visitor?: unknown
}

export const onRequestOptions = async (): Promise<Response> => empty()

/**
 * 记录一次页面访问。浏览器用 keepalive 上报，跨域来源（Vercel / GitHub Pages）也能写入同一个 D1。
 * 机器人访问会照常入库并打上 is_bot 标记，统计接口默认过滤。
 */
export const onRequestPost = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
    if (!env.ANALYTICS_DB) return json({ error: 'missing_binding' }, 503)

    const length = Number(request.headers.get('content-length') ?? 0)
    if (length > 4096) return json({ error: 'payload_too_large' }, 413)

    let body: TrackBody
    try {
        body = (await request.json()) as TrackBody
    } catch {
        return json({ error: 'invalid_json' }, 400)
    }

    const path = normalizePagePath(body.path)
    if (!path) return json({ error: 'invalid_path' }, 400)

    const visitor = clean(body.visitor, 64)
    const now = Date.now()
    const cf = cfProperties(request)
    const userAgent = clean(request.headers.get('user-agent'), 400)

    await env.ANALYTICS_DB.prepare(
        `INSERT INTO visits (created_at, day, page, url, referrer, ip, country, region, city, ua, visitor, is_bot)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
        now,
        dayKey(now),
        path,
        clean(body.url, 600),
        clean(body.referrer, 600),
        clientIp(request),
        clean(cf.country, 8),
        clean(cf.region, 80),
        clean(cf.city, 80),
        userAgent,
        /^[a-z0-9-]{8,64}$/i.test(visitor) ? visitor : '',
        looksLikeBot(userAgent) ? 1 : 0,
    ).run()

    return empty()
}
