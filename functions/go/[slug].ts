import { cfProperties, clean, clientIp, dayKey, looksLikeBot, type Env } from '../api/_utils'

/**
 * 推广 / 外链跳转白名单。
 * 只允许这里登记的目标，避免 /go/:slug 变成任意地址跳转（开放重定向）。
 * 新增一条后，文章里改用 `https://jamestang.cn/go/<slug>` 即可统计点击。
 */
const TARGETS: Record<string, string> = {
    'ahrefs-keyword': 'https://ahrefs.com/keyword-generator',
    'ahrefs-pricing': 'https://ahrefs.com/pricing',
    'bing-webmaster': 'https://www.bing.com/webmasters',
    'paddle-pricing': 'https://www.paddle.com/pricing',
    'stripe-pricing': 'https://stripe.com/pricing',
    neon: 'https://neon.com/pricing',
    railway: 'https://railway.com?referralCode=DXJMp6',
    digitalocean: 'https://www.digitalocean.com/pricing',
    'deploy-cost-railway': 'https://railway.com?referralCode=DXJMp6',
    'deploy-cost-digitalocean': 'https://www.digitalocean.com/pricing/droplets',
    runpod: 'https://www.runpod.io/pricing',
    langfuse: 'https://langfuse.com/pricing',
    'qdrant-cloud': 'https://qdrant.tech/pricing/',
}

const NO_STORE = {
    'cache-control': 'no-store',
    'x-robots-tag': 'noindex',
}

/**
 * 外链跳转与点击埋点。
 * 点击复用 visits 表，页面路径记为 `/go/<slug>`：统计页会自动把它列进热门页面，
 * 按 referrer 聚合即可知道是哪个文章带来的点击。写入失败不影响跳转。
 */
export const onRequestGet = async ({ request, env, params }: {
    request: Request
    env: Env
    params: Record<string, string>
}): Promise<Response> => {
    const slug = String(params.slug ?? '').trim().toLowerCase()
    const target = TARGETS[slug]
    if (!target) return new Response('Not Found', { status: 404, headers: NO_STORE })

    // 目标域来自白名单，query 只做透传，用来保留 utm 等来源标记，不会变成任意地址跳转。
    const destination = new URL(target)
    for (const [key, value] of new URL(request.url).searchParams) {
        destination.searchParams.append(key, value)
    }

    if (env.ANALYTICS_DB) {
        const now = Date.now()
        const cf = cfProperties(request)
        const userAgent = clean(request.headers.get('user-agent'), 400)
        try {
            await env.ANALYTICS_DB.prepare(
                `INSERT INTO visits (created_at, day, page, url, referrer, ip, country, region, city, ua, visitor, is_bot)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ).bind(
                now,
                dayKey(now),
                `/go/${slug}`,
                clean(destination.toString(), 600),
                clean(request.headers.get('referer'), 600),
                clientIp(request),
                clean(cf.country, 8),
                clean(cf.region, 80),
                clean(cf.city, 80),
                userAgent,
                '',
                looksLikeBot(userAgent) ? 1 : 0,
            ).run()
        } catch (error) {
            // 统计失败不能挡住跳转，但要留下痕迹：否则表结构变化会让点击数据静默归零。
            console.error(`[go] record click failed: ${slug}`, error)
        }
    }

    return new Response(null, { status: 302, headers: { location: destination.toString(), ...NO_STORE } })
}
