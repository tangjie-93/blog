<template>
    <section class="article-connections" aria-label="关联阅读">
        <nav v-if="post.tags.length" class="article-connections__tags" aria-label="按本文标签找文章">
            <span>继续探索</span>
            <a v-for="tag in post.tags" :key="tag" :href="withBase(articleTagLink(tag))">{{ tag }}</a>
        </nav>
        <template v-if="related.length">
            <h2>关联阅读</h2>
            <p class="article-connections__hint">按共同标签与所属专题整理，沿着当前问题继续阅读。</p>
            <ul class="article-connections__list">
                <li v-for="item in related" :key="item.post.url">
                    <a class="article-connections__link" :href="withBase(item.post.url)">
                        <strong>{{ item.post.title }}</strong>
                        <span class="article-connections__reason">{{ item.sharedTags.length ? `共同标签：${item.sharedTags.join(' · ')}` : `同一专题：${category}` }}</span>
                        <span v-if="item.post.note" class="article-connections__note">{{ item.post.note }}</span>
                    </a>
                </li>
            </ul>
        </template>
        <a class="article-connections__back" :href="withBase('/articles/')">返回文章库，查找其他主题 →</a>
    </section>
</template>

<script setup lang="ts">
import type { ArticleConnectionsProps } from '../../../../src/types/blog'
import { computed } from 'vue'
import { withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { articleTagLink, relatedArticles } from '../articleDiscovery'
import { categoryLabels, postCategory } from '../../articleTaxonomy.mjs'

const props = defineProps<ArticleConnectionsProps>()
const related = computed(() => relatedArticles(posts, props.post, 6))
const category = computed(() => categoryLabels[postCategory(props.post.url)] || postCategory(props.post.url))
</script>

<style scoped>
.article-connections {
    margin-top: 24px;
    padding-top: 24px;
    border-top: 1px solid var(--blog-border);

    & .article-connections__tags { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 24px; font-size: 13px; }
    & .article-connections__tags > span { margin-right: 4px; color: var(--blog-muted); }
    & .article-connections__tags a { padding: 5px 10px; border: 1px solid var(--blog-border); border-radius: 6px; color: var(--vp-c-brand-1); background: var(--blog-panel); }
    & h2 { margin: 0; font-size: 19px; line-height: 1.5; font-weight: 600; }
    & .article-connections__hint { margin: 8px 0 16px; color: var(--blog-muted); font-size: 13px; line-height: 1.8; }
    & .article-connections__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; list-style: none; padding: 0; margin: 0; }
    & .article-connections__list li { min-width: 0; }
    & .article-connections__link { display: flex; flex-direction: column; gap: 8px; height: 100%; padding: 16px; border: 1px solid var(--blog-border); border-radius: 9px; background: var(--blog-panel); overflow-wrap: anywhere; transition: background-color 160ms ease, border-color 160ms ease; }
    & .article-connections__link:hover, & .article-connections__tags a:hover { background: var(--blog-hover-bg); border-color: var(--blog-border-hover); }
    & strong { font-size: 14px; line-height: 1.7; font-weight: 600; }
    & .article-connections__reason { color: var(--vp-c-brand-1); font-size: 12px; line-height: 1.7; }
    & .article-connections__note { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.8; }
    & .article-connections__back { display: inline-block; margin-top: 18px; color: var(--vp-c-brand-1); font-size: 13px; line-height: 1.8; }
    @media (max-width: 599px) {
        & .article-connections__list { grid-template-columns: minmax(0, 1fr); }
    }
    @media (prefers-reduced-motion: reduce) {
        & .article-connections__link { transition: none; }
    }
}
</style>
