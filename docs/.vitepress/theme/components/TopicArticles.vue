<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { topicArticles } from '../articleDiscovery'
import { categoryLabels } from '../../articleTaxonomy.mjs'

const { page } = useData()

/** 专题首页的路径形如 articles/vue/index.md，第二段即专题名。 */
const category = computed(() => page.value.relativePath.match(/^articles\/([^/]+)\//)?.[1] || '')
const label = computed(() => categoryLabels[category.value] || category.value)
const list = computed(() => topicArticles(posts, category.value))
</script>

<template>
    <nav v-if="list.length" class="topic-articles" aria-label="本专题文章目录">
        <h2>本专题文章目录</h2>
        <p class="topic-articles__hint">{{ label }} 专题共 {{ list.length }} 篇文章，按阅读顺序排列。</p>
        <ol class="topic-articles__list">
            <li v-for="post in list" :key="post.url">
                <a :href="withBase(post.url)">{{ post.title }}</a>
            </li>
        </ol>
    </nav>
</template>

<style scoped>
.topic-articles {
    margin-top: 28px;
    padding-top: 20px;
    border-top: 1px solid var(--blog-border);

    & h2 { margin: 0; font-size: 19px; line-height: 1.5; font-weight: 600; }
    & .topic-articles__hint { margin: 8px 0 14px; color: var(--blog-muted); font-size: 13px; line-height: 1.8; }
    & .topic-articles__list {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 16px;
        margin: 0;
        padding: 0;
        list-style: none;
        counter-reset: topic-article;
    }
    & .topic-articles__list li { min-width: 0; }
    & .topic-articles__list a {
        display: flex;
        gap: 8px;
        padding: 5px 8px;
        border: 1px solid transparent;
        border-radius: 6px;
        color: var(--vp-c-text-1);
        font-size: 14px;
        line-height: 1.7;
        text-decoration: none;
        overflow-wrap: anywhere;
        transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
    }
    & .topic-articles__list a::before {
        counter-increment: topic-article;
        content: counter(topic-article, decimal) '.';
        flex: none;
        min-width: 1.6em;
        color: var(--blog-muted);
        font-variant-numeric: tabular-nums;
    }
    & .topic-articles__list a:hover {
        border-color: var(--blog-border-hover);
        background: var(--blog-hover-bg);
        color: var(--vp-c-brand-1);
    }
    @media (max-width: 599px) {
        & .topic-articles__list { grid-template-columns: minmax(0, 1fr); }
    }
    @media (prefers-reduced-motion: reduce) {
        & .topic-articles__list a { transition: none; }
    }
}
</style>
