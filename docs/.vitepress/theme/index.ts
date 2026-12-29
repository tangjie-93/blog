import { useData, type Theme } from 'vitepress'
import { computed, h } from 'vue'
import { ElConfigProvider, ID_INJECTION_KEY, ZINDEX_INJECTION_KEY } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import enUs from 'element-plus/es/locale/lang/en'
import 'element-plus/theme-chalk/base.css'
/** 只引入实际用到的组件样式，避免整包 355KB 的 Element Plus 主题进首屏。 */
import 'element-plus/theme-chalk/el-button.css'
import 'element-plus/theme-chalk/el-input.css'
import 'element-plus/theme-chalk/el-select.css'
import 'element-plus/theme-chalk/el-option.css'
import 'element-plus/theme-chalk/el-popper.css'
import 'element-plus/theme-chalk/el-scrollbar.css'
import 'element-plus/theme-chalk/el-tag.css'
import 'element-plus/theme-chalk/el-icon.css'
import 'element-plus/theme-chalk/el-dialog.css'
import 'element-plus/theme-chalk/el-overlay.css'
import 'element-plus/theme-chalk/el-empty.css'
import 'element-plus/theme-chalk/el-collapse.css'
import 'element-plus/theme-chalk/el-collapse-item.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import DefaultTheme from 'vitepress/theme'
import BlogList from './components/BlogList.vue'
import ArticleDates from './components/ArticleDates.vue'
import ArticleConnections from './components/ArticleConnections.vue'
import ArticleReadingCabin from './components/ArticleReadingCabin.vue'
import ArticleOutlineFollow from './components/ArticleOutlineFollow.vue'
import ArticleBreadcrumb from './components/ArticleBreadcrumb.vue'
import TopicArticles from './components/TopicArticles.vue'
import { data as posts } from '../posts.data'
import { getPostPageUrl } from './blog'
import { isTopicIndex } from '../articleTaxonomy.mjs'
import Tags from './components/Tags.vue'
import Valine from './components/Valine.vue'
import HomePage from './components/HomePage.vue'
import GlobalNeuralBackdrop from './components/GlobalNeuralBackdrop.vue'
import RunnableExample from './components/RunnableExample.vue'
import { trackPageView } from './analytics'
import './style.css'
import './element.css'

function numberDocumentOutline() {
    const links = document.querySelectorAll<HTMLElement>('.VPDocOutlineItem.root > li > .outline-link')
    links.forEach((link, index) => {
        const text = link.textContent?.trim() || ''
        if (/^(?:\d+[.、)）]|[一二三四五六七八九十]+、)/u.test(text)) return
        link.textContent = `${index + 1}、${text}`
    })
}

function numberDocumentHeadings() {
    const headings = document.querySelectorAll<HTMLElement>('.vp-doc h2, .vp-doc h3')
    let section = 0
    let subsection = 0
    headings.forEach((heading) => {
        const text = heading.textContent?.trim() || ''
        const isSubsection = heading.tagName === 'H3'
        if (!isSubsection) {
            section += 1
            subsection = 0
        } else {
            subsection += 1
        }
        if (/^(?:\d+(?:[.、)）]|\s+)|[一二三四五六七八九十]+、)/u.test(text)) return
        const prefix = isSubsection ? `${section}.${subsection} ` : `${section}、`
        heading.insertBefore(document.createTextNode(prefix), heading.firstChild)
    })
}

/** pageClass 可同时声明多个类名，逐项匹配以免归档页误挂评论区。 */
function hasPageClass(pageClass: unknown, name: string): boolean {
    return String(pageClass ?? '').split(/\s+/).includes(name)
}

export default {
    extends: DefaultTheme,
    Layout: () => {
        const { page, lang } = useData()
        /** Element Plus 的日期、分页等组件文案跟随站点语言。 */
        const elementLocale = computed(() => lang.value.toLowerCase().startsWith('en') ? enUs : zhCn)
        const isArticle = () => page.value.relativePath.startsWith('articles/') && !hasPageClass(page.value.frontmatter.pageClass, 'blog-archive')
        return h(ElConfigProvider, { locale: elementLocale.value }, () => h(DefaultTheme.Layout, null, {
            // 全站神经网络背景：固定在最底层，桌面端启用，窄屏自动退回样式渐变。
            'layout-top': () => h(GlobalNeuralBackdrop),
            // 阅读舱：顶部进度光带常驻，右侧目录上方挂章节环；面包屑与 JSON-LD 同层。
            'doc-before': () => isArticle() ? [h(ArticleBreadcrumb), h(ArticleReadingCabin, { variant: 'band' })] : null,
            'aside-outline-before': () => isArticle() ? h(ArticleReadingCabin, { variant: 'ring' }) : null,
            'aside-outline-after': () => h(ArticleOutlineFollow),
            'doc-after': () => {
                if (!isArticle()) return null
                // cleanUrls 下文章链接没有 .html，而 getPostPageUrl 仍带后缀，需要归一后比较。
                const url = getPostPageUrl(page.value.relativePath).replace(/\.html$/, '')
                const post = posts.find(post => post.url.replace(/\.html$/, '') === url)
                return [post ? h(ArticleDates, { post, class: 'article-footer-dates' }) : null,
                    post && !isTopicIndex(post.url) ? h(ArticleConnections, { post }) : null, h(Valine)]
            },
        }))
    },
    /** 保留旧文章中的组件标签，使迁移无需修改正文。 */
    enhanceApp({ app, router }) {
        app.provide(ID_INJECTION_KEY, { prefix: 1024, current: 0 })
        app.provide(ZINDEX_INJECTION_KEY, { current: 0 })
        app.component('BlogList', BlogList)
        app.component('TopicArticles', TopicArticles)
        app.component('Tags', Tags)
        app.component('Valine', Valine)
        app.component('HomePage', HomePage)
        app.component('RunnableExample', RunnableExample)
        if (import.meta.env.PROD && typeof window !== 'undefined') {
            Object.defineProperty(window, '__GIT_INFO__', {
                value: Object.freeze({
                    id: import.meta.env.VITE_GIT_COMMIT_ID || 'unknown',
                    shortId: (import.meta.env.VITE_GIT_COMMIT_ID || 'unknown').slice(0, 7),
                    branch: import.meta.env.VITE_GIT_BRANCH || 'unknown',
                    commitTime: import.meta.env.VITE_GIT_COMMIT_TIME || 'unknown',
                    buildTime: import.meta.env.VITE_BUILD_TIME || 'unknown',
                    version: import.meta.env.VITE_APP_VERSION || 'unknown',
                }),
                configurable: false,
                enumerable: false,
                writable: false,
            })
        }
        router.onAfterRouteChanged = () => {
            trackPageView()
            if (typeof window !== 'undefined') window.setTimeout(() => {
                numberDocumentHeadings()
                numberDocumentOutline()
                document.querySelectorAll<HTMLElement>('.VPSidebarItem .text').forEach((title) => {
                    title.title = title.textContent?.trim() || ''
                })
            }, 0)
        }
        // 首屏不一定会触发 onAfterRouteChanged，补一次上报，模块内会去重。
        if (typeof window !== 'undefined') window.setTimeout(() => trackPageView(), 200)
    },
} satisfies Theme
