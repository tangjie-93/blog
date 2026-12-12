<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { encodePostPath } from '../blog'

const { page, theme } = useData()

/** 面包屑层级与构建期注入的 JSON-LD BreadcrumbList 保持一致：首页 › 文章 › 专题 › 当前标题。 */
const category = computed(() => page.value.relativePath.match(/^articles\/([^/]+)\//)?.[1] || '')

/** 侧栏第一项的 “xxx 专题” 即专题中文名，直接复用导航文案，避免两处翻译漂移。 */
function readSidebarTopic(sidebar: unknown, key: string): string {
    if (!sidebar || typeof sidebar !== 'object' || Array.isArray(sidebar)) return ''
    const groups = (sidebar as Record<string, unknown>)[key]
    const first = Array.isArray(groups) ? groups[0] as { text?: unknown } | undefined : undefined
    return typeof first?.text === 'string' ? first.text : ''
}

const topic = computed(() => {
    if (!category.value) return ''
    return readSidebarTopic(theme.value.sidebar, `/articles/${category.value}/`).replace(/ 专题$/, '').trim()
})

const topicLink = computed(() => withBase(encodePostPath(`/articles/${category.value}/`)))
const title = computed(() => page.value.title || '')
</script>

<template>
    <nav class="article-breadcrumb" aria-label="面包屑">
        <ol>
            <li><a :href="withBase('/')">首页</a></li>
            <li><a :href="withBase('/articles/')">文章</a></li>
            <li v-if="topic"><a :href="topicLink">{{ topic }}</a></li>
            <li v-if="title" class="article-breadcrumb__current" aria-current="page" :title="title">{{ title }}</li>
        </ol>
    </nav>
</template>

<style scoped>
.article-breadcrumb {
    margin: 0 0 14px;
    color: var(--blog-muted, var(--vp-c-text-3));
    font-size: 12px;
    line-height: 1.6;

    & ol { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; margin: 0; padding: 0; list-style: none; }
    & li { display: flex; align-items: center; min-width: 0; }
    & li + li::before { content: '›'; margin-right: 6px; color: var(--blog-muted, var(--vp-c-text-3)); opacity: .72; }
    & a { color: var(--vp-c-text-2); text-decoration: none; transition: color 160ms ease; }
    & a:hover { color: var(--vp-c-brand-1); }
    & .article-breadcrumb__current { max-width: 100%; overflow: hidden; color: var(--vp-c-text-1); white-space: nowrap; text-overflow: ellipsis; }
    /* 窄屏只保留 首页 › 文章 › 专题，标题交给正文 h1。 */
    @media (max-width: 599px) {
        & .article-breadcrumb__current { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
        & a { transition: none; }
    }
}
</style>
