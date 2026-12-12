/**
 * 收敛 Pages 项目生产域：同一份内容只保留主站域名，避免重复收录。
 * 只精确匹配项目生产域，不影响主站、自定义域与每次部署的临时预览域。
 */
const PRODUCTION_HOST = 'tangjie-blog.pages.dev'
const CANONICAL_ORIGIN = 'https://jamestang.cn'

export const onRequest = async ({ request, next }: { request: Request, next: () => Promise<Response> }): Promise<Response> => {
    const url = new URL(request.url)
    if (url.hostname !== PRODUCTION_HOST) return next()
    return Response.redirect(`${CANONICAL_ORIGIN}${url.pathname}${url.search}`, 301)
}
