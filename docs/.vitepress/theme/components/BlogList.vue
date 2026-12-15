<template>
    <section ref="listElement" class="blog-list" :class="{ 'blog-list--fit': fitActive, 'blog-list--rows': viewMode === 'list' }" :aria-label="tr('文章列表')">
        <div class="blog-list__view-toolbar">
            <slot name="toolbar" />
            <div class="blog-list__view-controls">
                <div class="blog-list__icon-switch" role="group" :aria-label="tr('按创建日期排序')">
                    <ElTooltip :content="tr('从新到旧')" :trigger="['hover', 'focus']" placement="top" :show-after="200" :enterable="false">
                        <button type="button" :aria-label="tr('从新到旧')" :aria-pressed="dateOrder === 'newest'" @click="dateOrder = 'newest'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h11M4 11h8M4 17h5m8-5v8m-3-3 3 3 3-3" /></svg></button>
                    </ElTooltip>
                    <ElTooltip :content="tr('从旧到新')" :trigger="['hover', 'focus']" placement="top" :show-after="200" :enterable="false">
                        <button type="button" :aria-label="tr('从旧到新')" :aria-pressed="dateOrder === 'oldest'" @click="dateOrder = 'oldest'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h5M4 11h8M4 17h11m2-5V4m-3 3 3-3 3 3" /></svg></button>
                    </ElTooltip>
                </div>
                <div class="blog-list__icon-switch blog-list__view-switch" role="group" :aria-label="tr('文章展示形式')">
                    <ElTooltip :content="tr('卡片')" :trigger="['hover', 'focus']" placement="top" :show-after="200" :enterable="false">
                        <button type="button" :aria-label="tr('卡片')" :aria-pressed="viewMode === 'cards'" @click="setViewMode('cards')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" /></svg></button>
                    </ElTooltip>
                    <ElTooltip :content="tr('列表')" :trigger="['hover', 'focus']" placement="top" :show-after="200" :enterable="false">
                        <button type="button" :aria-label="tr('列表')" :aria-pressed="viewMode === 'list'" @click="setViewMode('list')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01" /></svg></button>
                    </ElTooltip>
                </div>
            </div>
        </div>
        <div ref="gridViewport" class="blog-list__viewport">
            <div :key="`${props.tag || ''}-${props.type || ''}-${page}`" class="blog-list__grid" :style="gridStyle">
                <a v-for="(post, index) in visiblePosts" :key="post.url" class="blog-list__card" :href="withBase(post.url)" :aria-label="displayTitle(post.title)" :data-linked="highlight === post.url || undefined">
                    <div class="blog-list__eyebrow">
                        <span class="blog-list__type" :title="viewMode === 'list' ? categoryLabel(post) : undefined"><i class="blog-list__type-dot" :style="{ '--type-hue': categoryHue(post.url) }" aria-hidden="true" />{{ viewMode === 'cards' ? categoryLabel(post) : (post.type || tr('技术笔记')) }}</span>
                        <span class="blog-list__index" aria-hidden="true">{{ String((page - 1) * pageSize + index + 1).padStart(2, '0') }}</span>
                    </div>
                    <h2 class="blog-list__title" :title="displayTitle(post.title)"><span class="blog-list__title-text">{{ displayTitle(post.title) }}<span v-if="viewMode === 'cards'" class="blog-list__arrow" aria-hidden="true">↗</span></span></h2>
                    <p v-if="post.note" class="blog-list__note"><span class="blog-list__summary" v-html="renderInlineMarkdown(post.note)"></span></p>
                    <div class="blog-list__meta">
                        <div class="blog-list__tags" :title="post.tags.join(' · ')">
                            <span v-for="tag in post.tags.slice(0, viewMode === 'cards' ? 2 : post.tags.length)" :key="tag" class="blog-list__tag">{{ tag }}</span>
                            <span v-if="viewMode === 'cards' && post.tags.length > 2" class="blog-list__tag blog-list__tag--rest">+{{ post.tags.length - 2 }}</span>
                        </div>
                        <ArticleDates :post="post" compact />
                    </div>
                </a>
            </div>
            <p v-if="!filteredPosts.length" class="blog-list__empty">{{ tr('没有匹配的文章，试试减少关键词或清除筛选。') }}</p>
            <footer ref="pagination" class="blog-list__pagination">
                <p class="blog-list__count" role="status" aria-live="polite" aria-atomic="true">
                    <strong>{{ isEn ? `${filteredPosts.length} articles` : `共 ${filteredPosts.length} 篇文章` }}</strong>
                    <span v-if="filteredPosts.length">{{ isEn ? `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, filteredPosts.length)}` : `当前 ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, filteredPosts.length)} 篇` }}</span>
                </p>
                <div class="blog-list__pagination-controls">
                    <ElButton native-type="button" :disabled="page === 1" @click="changePage(page - 1)">{{ tr('上一页') }}</ElButton>
                    <ElSelect :model-value="page" class="blog-list__page-select" :aria-label="tr('选择页码')" @change="changePage">
                        <ElOption v-for="number in pageCount" :key="number" :value="number" :label="isEn ? `Page ${number} / ${pageCount}` : `第 ${number} / ${pageCount} 页`" />
                    </ElSelect>
                    <ElButton native-type="button" :disabled="page === pageCount" @click="changePage(page + 1)">{{ tr('下一页') }}</ElButton>
                </div>
            </footer>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElButton, ElSelect, ElOption, ElTooltip } from 'element-plus'
import { withBase } from 'vitepress'
import { data as allPosts } from '../../posts.data'
import ArticleDates from './ArticleDates.vue'
import { filterPosts, renderInlineMarkdown, sortPostsByDate, uniqueArticles } from '../blog'
import type { PostDateOrder, PostYearFilter } from '../blog'
import type { BlogListProps, ArticleViewMode as ViewMode } from '../../../../src/types/blog'
import { searchArticles } from '../articleDiscovery'
import { articleGroups, categoryLabels, postCategory } from '../../articleTaxonomy.mjs'
import { useFitPageSize } from '../useFitPageSize'
import { useI18n } from '../i18n'

const { isEn, tr } = useI18n()

const props = defineProps<BlogListProps & { year?: 'all' | number | 'unknown', highlight?: string }>()
/** 列表只展示真实文章，目录首页由专题入口承担，统计口径与其他页面一致。 */
const posts = uniqueArticles(allPosts)
const viewMode = ref<ViewMode>('cards')
const viewStorageKey = 'blog-article-view'
function setViewMode(mode: ViewMode): void {
    if (mode === viewMode.value) return
    viewMode.value = mode
    page.value = 1
    try { localStorage.setItem(viewStorageKey, mode) } catch { /* 存储不可用时仍可正常切换。 */ }
}
onMounted(() => {
    try {
        if (localStorage.getItem(viewStorageKey) === 'list') viewMode.value = 'list'
    } catch { /* SSR 和限制存储的浏览器均保留默认卡片视图。 */ }
})
const page = ref(1)
const listElement = ref<HTMLElement | null>(null)
const gridViewport = ref<HTMLElement | null>(null)
const pagination = ref<HTMLElement | null>(null)
const selectedYear = computed<PostYearFilter>(() => props.year ?? 'all')
const dateOrder = ref<PostDateOrder>('newest')
const scopedPosts = computed(() => searchArticles(filterPosts(posts, props), props.query).filter(post => {
    const category = postCategory(post.url)
    if (props.category) return category === props.category
    if (!props.group) return true
    return articleGroups.find(group => group.id === props.group)?.categories.includes(category) ?? false
}))
const filteredPosts = computed(() => sortPostsByDate(
    selectedYear.value === 'all' ? scopedPosts.value : scopedPosts.value.filter(post => (post.createdYear ?? 'unknown') === selectedYear.value),
    dateOrder.value
))

const { pageSize, gridStyle, active: fitActive } = useFitPageSize(gridViewport, {
    enabled: props.fitScreen === true,
    fallbackSize: 24,
    minCardWidth: () => viewMode.value === 'list' ? Number.MAX_SAFE_INTEGER : 300,
    // 按紧凑高度计算排数，再均分可用高度铺满视口；列表仍保持紧凑行高。
    minCardHeight: () => viewMode.value === 'list' ? 60 : 132,
    maxCardHeight: () => viewMode.value === 'list' ? 64 : undefined,
    maxRows: () => viewMode.value === 'list' ? Number.POSITIVE_INFINITY : 4,
    minViewportWidth: props.fitMinViewportWidth ?? 900,
    minViewportHeight: 640,
    footer: pagination
})
const pageCount = computed(() => Math.max(1, Math.ceil(filteredPosts.value.length / pageSize.value)))
const visiblePosts = computed(() => filteredPosts.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))

let summaryObserver: ResizeObserver | undefined
function observeSummaries(): void {
    summaryObserver?.disconnect()
    if (!fitActive.value || viewMode.value !== 'cards') return
    gridViewport.value?.querySelectorAll<HTMLElement>('.blog-list__note').forEach(note => summaryObserver?.observe(note))
}
onMounted(() => {
    if (typeof ResizeObserver === 'undefined') return
    // 摘要占用标题与元信息之间的剩余空间，按完整行截断，不在有空位时提前省略。
    summaryObserver = new ResizeObserver(entries => {
        for (const { target, contentRect } of entries) {
            const note = target as HTMLElement
            const lineHeight = Number.parseFloat(getComputedStyle(note).lineHeight)
            const lines = Math.max(1, Math.min(3, Math.floor((contentRect.height + 0.1) / lineHeight)))
            note.style.setProperty('--blog-summary-lines', String(lines))
        }
    })
    observeSummaries()
})
watch([visiblePosts, fitActive, viewMode], observeSummaries, { flush: 'post' })
onBeforeUnmount(() => summaryObserver?.disconnect())

/** 分类名比每张卡都重复的“技术”更有辨识度，色相与星图聚类保持一致。 */
function categoryLabel(post: { url: string, type?: string }): string {
    const category = postCategory(post.url)
    return tr(categoryLabels[category] || post.type || '技术笔记')
}
function categoryHue(url: string): number {
    const category = postCategory(url)
    const index = articleGroups.findIndex(group => group.categories.includes(category))
    return 186 + (112 * Math.max(index, 0)) / Math.max(1, articleGroups.length - 1)
}

/** 归档卡片已用右上角编号表示顺序，标题保留正文名称即可。 */
function displayTitle(title: string): string {
    return title.replace(/^\d+[、.．]\s*/, '')
}

/** 切换到指定页；整屏模式下列表已完整可见，无需滚动。 */
async function changePage(nextPage: number): Promise<void> {
    page.value = Math.max(1, Math.min(nextPage, pageCount.value))
    await nextTick()
    if (!fitActive.value) listElement.value?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

watch([() => props.query, () => props.tag, () => props.type, () => props.group, () => props.category, selectedYear, dateOrder], () => { page.value = 1 })
watch(pageSize, () => { page.value = Math.min(page.value, pageCount.value) })
</script>

<style scoped>
.blog-list {
    scroll-margin-top: calc(var(--vp-nav-height) + 12px);
    padding: 0 var(--blog-page-gutter) 16px;

    &.blog-list--fit {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;

        & .blog-list__viewport { display: flex; flex: 1; flex-direction: column; min-height: 0; }
        & .blog-list__grid { flex: none; gap: 8px; }
        & .blog-list__pagination { flex-shrink: 0; margin-top: auto; }
        &:not(.blog-list--rows) {
            & .blog-list__card { min-height: 140px; }
            & .blog-list__eyebrow { line-height: 1.2; }
            & .blog-list__title-text { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            & .blog-list__note { display: block; flex: 1; min-height: 0; margin-top: 3px; }
            & .blog-list__summary { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--blog-summary-lines, 3); overflow: hidden; }
            & .blog-list__meta { margin-top: auto; padding-top: 6px; gap: 3px; border-top: 1px solid var(--blog-border); }
            & .blog-list__tags { flex-wrap: nowrap; overflow: hidden; }
            & .blog-list__tag { flex-shrink: 0; padding: 1px 5px; font-size: 11px; line-height: 1.35; }
        }
    }
    &:not(.blog-list--rows) {
        & .blog-list__grid { grid-auto-rows: 1fr; align-items: stretch; }
        & .blog-list__card { min-height: 150px; padding: 5px 12px; }
        & .blog-list__eyebrow, & .blog-list__title, & .blog-list__note, & .blog-list__meta { flex-shrink: 0; }
        & .blog-list__eyebrow { margin-bottom: 2px; line-height: 1.35; }
        & .blog-list__title { font-size: 16px; font-weight: 600; line-height: 1.3; }
        & .blog-list__title-text { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
        & .blog-list__note { margin-top: 4px; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.55; -webkit-line-clamp: 3; }
        & .blog-list__meta { margin-top: auto; padding-top: 3px; gap: 3px 8px; font-size: 11px; }
        & .blog-list__meta .article-dates { margin-left: auto; justify-content: flex-end; }
    }
    & .blog-list__count {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        margin: 0;
        color: var(--blog-muted);
        font-size: 12px;
        font-variant-numeric: tabular-nums;

        & strong { color: var(--vp-c-text-2); font-weight: 500; }
    }
    & .blog-list__grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
        gap: 12px;
        align-content: start;
        animation: blog-content-enter 200ms ease-out;
    }
    & .blog-list__card {
        display: flex;
        flex-direction: column;
        position: relative;
        min-width: 0;
        padding: 12px 14px;
        border: 1px solid var(--blog-border, var(--vp-c-divider));
        border-radius: var(--blog-radius);
        background: var(--blog-panel, var(--vp-c-bg-soft));
        overflow-wrap: anywhere;
        color: var(--vp-c-text-1);
        text-decoration: none;
        cursor: pointer;
        box-shadow: var(--blog-surface-shadow);
        transition: border-color 180ms ease, box-shadow 180ms ease;

        &:hover, &:focus-within {
            border-color: var(--blog-border-hover);
            box-shadow: var(--blog-hover-shadow);
            & .blog-list__title-text { color: var(--vp-c-brand-1); }
        }
        &:focus-visible { outline: 2px solid var(--blog-focus-ring); outline-offset: 3px; }
        /* 星图悬停时指向同一篇文章，列表里给出同源的青色描边。 */
        &[data-linked] {
            border-color: var(--vp-c-brand-1);
            box-shadow: inset 0 0 0 1px var(--vp-c-brand-1), 0 0 22px rgba(88, 229, 203, .16);
            & .blog-list__title-text { color: var(--vp-c-brand-1); }
        }
    }
    & .blog-list__eyebrow {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 4px;
        line-height: 1.5;
        color: var(--blog-muted);
        font-size: 12px;
        font-weight: 500;
        letter-spacing: 0.08em;
        text-transform: uppercase;
    }
    & .blog-list__type { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
    & .blog-list__type-dot { flex: none; width: 6px; height: 6px; border-radius: 50%; background: hsl(var(--type-hue, 186) 78% 60%); }
    & .blog-list__index {
        color: var(--blog-muted, var(--vp-c-text-2));
        font-family: var(--vp-font-family-mono);
        font-size: 12px;
        font-weight: 400;
    }
    & .blog-list__title {
        margin: 0;
        padding: 0;
        border: 0;
        font-size: 18px;
        line-height: 1.55;
        letter-spacing: -0.02em;

        & .blog-list__title-text {
            display: block;
            position: relative;
            padding-right: 22px;
            color: var(--vp-c-text-1);
            transition: color 180ms ease;
        }
    }
    & .blog-list__arrow {
        position: absolute;
        top: 0;
        right: 0;
        color: var(--blog-muted);
        font-size: 16px;
        font-weight: 400;
    }
    & .blog-list__note {
        display: -webkit-box;
        margin: 6px 0 0;
        color: var(--vp-c-text-2);
        font-size: 14px;
        line-height: 1.55;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }
    & .blog-list__summary { display: contents; }
    & .blog-list__meta {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 5px;
        margin-top: 10px;
        font-size: 12px;
        color: var(--blog-muted, var(--vp-c-text-2));
    }
    & .blog-list__meta .article-dates { margin-left: auto; justify-content: flex-end; }
    & .blog-list__tags { display: contents; }
    &:not(.blog-list--rows) {
        & .blog-list__meta { padding-top: 7px; border-top: 1px solid var(--blog-border); }
        & .blog-list__tags { display: flex; flex-wrap: wrap; flex: 1; min-width: 0; gap: inherit; }
        & .blog-list__tag { max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
    }
    & .blog-list__tag {
        padding: 2px 8px;
        background: var(--blog-hover-bg);
        border-radius: 5px;
        font-size: 12px;
        line-height: 1.6;
    }
    & .blog-list__tag--rest { color: var(--blog-muted); }
    & .blog-list__empty {
        margin: 0;
        padding: 32px;
        border: 1px dashed var(--blog-border, var(--vp-c-divider));
        border-radius: 12px;
        color: var(--vp-c-text-2);
        text-align: center;
    }
    & .blog-list__pagination {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px 16px;
        padding-top: 12px;
        font-variant-numeric: tabular-nums;
    }
    & .blog-list__pagination-controls { display: flex; align-items: center; gap: 8px; }
    & .el-button { min-height: 44px; margin: 0; }
    & .blog-list__page-select { width: 148px; }
    & :deep(.el-select__wrapper) { min-height: 44px; }
    @media (min-width: 641px) and (max-width: 1023px) {
        & .blog-list__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 640px) {
        & .blog-list__grid { grid-template-columns: 1fr; gap: 10px; }
        & .blog-list__card { padding: 14px 16px; }
        & .blog-list__title { font-size: 17px; }
        & .blog-list__count { width: 100%; justify-content: space-between; font-size: 13px; }
        & .blog-list__pagination { width: 100%; }
        & .blog-list__pagination-controls { width: 100%; display: grid; grid-template-columns: 1fr auto 1fr; gap: 6px; }
        & .el-button { min-width: 0; padding-inline: 8px; }
        & .blog-list__page-select { width: 130px; }
        & .blog-list__view-controls { width: 100%; margin-left: 0; flex-wrap: wrap; justify-content: flex-start; }
        & .blog-list__view-switch { margin-left: auto; }
    }
    & .blog-list__view-toolbar {
        display: flex; align-items: center; gap: 12px; flex-shrink: 0; min-width: 0; padding: 2px 0 10px; overflow-x: auto;
        &::-webkit-scrollbar { height: 6px; }
        &::-webkit-scrollbar-track { background: transparent; }
        &::-webkit-scrollbar-thumb { background: var(--blog-border-hover); border-radius: 999px; }
        &::-webkit-scrollbar-thumb:hover { background: var(--blog-muted); }
        @supports not selector(::-webkit-scrollbar) {
            scrollbar-width: thin;
            scrollbar-color: var(--blog-border-hover) transparent;
        }
        @media (max-width: 640px) { flex-wrap: wrap; overflow-x: visible; gap: 10px; }
    }
    & .blog-list__view-controls { display: flex; align-items: center; flex-shrink: 0; gap: 8px; margin-left: auto; }
    & .blog-list__icon-switch {
        display: inline-flex; flex-shrink: 0; gap: 3px; height: 44px; box-sizing: border-box; padding: 3px; border: 1px solid var(--blog-border); border-radius: 8px; background: var(--blog-panel);
        & button { display: inline-grid; place-items: center; width: 36px; border-radius: 5px; color: var(--vp-c-text-2); cursor: pointer; }
        & button:hover { background: var(--blog-hover-bg); color: var(--vp-c-text-1); }
        & button[aria-pressed='true'] { background: var(--blog-selected-bg); color: var(--blog-selected-text); box-shadow: inset 0 0 0 1px var(--blog-selected-border); }
        & button:focus-visible { outline: 2px solid var(--blog-focus-ring); outline-offset: -2px; }
        & svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
    }
    &.blog-list--rows {
        & .blog-list__grid { grid-template-columns: 1fr; gap: 6px; }
        & .blog-list__card { display: grid; grid-template-columns: 52px minmax(0, 1fr) minmax(270px, .38fr); grid-template-rows: auto auto; align-content: center; gap: 3px 16px; padding: 5px 14px; border-radius: 8px; }
        & .blog-list__eyebrow { grid-column: 1; grid-row: 1 / 3; flex-direction: column-reverse; align-items: flex-start; justify-content: flex-end; gap: 4px; margin: 0; padding-top: 2px; line-height: 1.5; letter-spacing: 0; }
        & .blog-list__index { font-size: 13px; }
        & .blog-list__title { grid-column: 2; font-size: 17px; line-height: 1.4; min-width: 0; }
        & .blog-list__title-text { display: block; padding-right: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        & .blog-list__note { grid-column: 2; margin: 0; font-size: 14px; line-height: 1.45; -webkit-line-clamp: 1; }
        & .blog-list__meta { grid-column: 3; grid-row: 1 / 3; align-self: center; justify-content: flex-end; margin: 0; padding-top: 0; gap: 4px 6px; }
        & .blog-list__tag { padding: 1px 4px; line-height: 1.4; }
        @media (min-width: 900px) {
            & .blog-list__tags { display: flex; width: 100%; justify-content: safe flex-end; gap: inherit; overflow: hidden; white-space: nowrap; }
            & .blog-list__tag { flex-shrink: 0; }
        }
        @media (max-width: 1100px) {
            & .blog-list__card { grid-template-columns: 40px minmax(0, 1fr) 270px; }
            & .blog-list__meta { gap: 2px 4px; }
        }
        @media (max-width: 899px) {
            & .blog-list__card { grid-template-columns: 40px minmax(0, 1fr); grid-template-rows: auto auto auto; }
            & .blog-list__eyebrow { grid-row: 1 / 4; }
            & .blog-list__meta { grid-column: 2; grid-row: 3; justify-content: flex-start; }
            & .blog-list__tag { display: inline; }
            & .blog-list__meta .article-dates { justify-content: flex-start; }
        }
        @media (max-width: 640px) {
            & .blog-list__card { grid-template-columns: 30px minmax(0, 1fr); gap: 6px 10px; padding: 12px; }
            & .blog-list__eyebrow > span:first-child { display: none; }
            & .blog-list__title-text { display: -webkit-box; white-space: normal; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
        }
    }
    @media (prefers-reduced-motion: reduce) {
        & .blog-list__card, & .blog-list__title-text, & .el-button { transition: none; }
        & .blog-list__card:hover { transform: none; }
    }
}
</style>
