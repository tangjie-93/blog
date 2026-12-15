<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import { RAG_READING_PATH } from '../../../../src/ragReadingPath'
import { articleGroups, categoryLabels, postCategory } from '../../articleTaxonomy.mjs'
import { data as allPosts } from '../../posts.data'
import ArticleNebula from './ArticleNebula.vue'
import BlogList from './BlogList.vue'
import { parseArticleFilters, serializeArticleFilters } from '../articleDiscovery'
import type { PostYearFilter } from '../blog'
import { uniqueArticles } from '../blog'
import { createTagCatalog } from '../tags'
import { useI18n } from '../i18n'

const { tr } = useI18n()

/** 侧栏、星图与列表共用同一批真实文章，目录首页不再计入篇数。 */
const posts = uniqueArticles(allPosts)

/** 同一套线性图标，颜色继承分类按钮，文字仍提供完整语义。 */
const groupIcons: Record<string, string> = {
    languages: 'm8 7-5 5 5 5m8-10 5 5-5 5m-3-13-2 16',
    engineering: 'm12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5',
    ai: 'M8 8h8v8H8zM6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
    backend: 'M4 3h16v7H4zM4 14h16v7H4zM8 6.5h.01M8 17.5h.01M12 6.5h5M12 17.5h5',
    graphics: 'm12 3 9 5v8l-9 5-9-5V8l9-5Zm-9 5 9 5 9-5m-9 5v8M7.5 5.5l9 5',
    source: 'M6 6v12m0-9h8a4 4 0 0 0 4-4M4 4h4v4H4zM4 16h4v4H4zM16 2h4v4h-4z',
    indie: 'M14 3h7v7m0-7L10 14M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
}
const { site, theme } = useData()
const ragStartUrl = withBase(encodeURI(RAG_READING_PATH[0].path) + (site.value.cleanUrls ? '' : '.html'))
/** 复用真实导航入口；没有目录首页的旧专题回退到已配置的首篇文章。 */
function categoryHome(category: string): string {
    const groups = theme.value.sidebar?.[`/articles/${category}/`]
    return groups?.[0]?.link || groups?.[0]?.items?.[0]?.link || ''
}
const selectedGroup = ref('')
const selectedCategory = ref('')
const query = ref('')
const selectedTag = ref('')
/** 检索台与列表共用同一年份筛选；星图里点年份条会同步到这里。 */
const selectedYear = ref<PostYearFilter>('all')
/** 星图悬停的文章，用于在列表里高亮同一张卡片。 */
const highlightedUrl = ref('')
const tagOptions = createTagCatalog(posts).entries
const hasFilters = computed(() => Boolean(query.value || selectedTag.value || selectedGroup.value || selectedCategory.value))
const activeGroup = computed(() => articleGroups.find(group => group.id === selectedGroup.value))
const title = computed(() => selectedCategory.value
    ? tr(categoryLabels[selectedCategory.value] || selectedCategory.value)
    : tr(activeGroup.value?.text || '全部文章'))
const count = (categories: string[]) => posts.filter(post => categories.includes(postCategory(post.url))).length
/** 切换文章方向与专题，其余查询条件保持不变。 */
function select(group: string, category = ''): void {
    selectedGroup.value = group
    selectedCategory.value = category
}
/** 更新可分享地址，保留浏览器现有历史状态，不产生逐字输入的历史记录。 */
function syncUrl(): void {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    url.search = serializeArticleFilters(url.search, { group: selectedGroup.value, category: selectedCategory.value, query: query.value, tag: selectedTag.value })
    window.history.replaceState(window.history.state, '', url)
}
/** 从当前地址恢复筛选，用于首次打开、刷新和浏览器前进后退。 */
function restore(): void {
    const filters = parseArticleFilters(window.location.search)
    selectedGroup.value = filters.group
    selectedCategory.value = filters.category
    query.value = filters.query
    selectedTag.value = filters.tag
}
/** 清除所有文章库筛选，年份等列表内部状态由重新挂载一并恢复。 */
function resetFilters(): void {
    select('')
    query.value = ''
    selectedTag.value = ''
    selectedYear.value = 'all'
    highlightedUrl.value = ''
    resetKey.value++
}
/** 点星团只切换专题，保留当前的搜索与标签条件。 */
function selectGroup(group: string): void {
    select(group, '')
}
/** 年份条与工具栏下拉共用一份状态，任何一侧变更都会同步另一侧。 */
function selectYear(value: PostYearFilter): void {
    selectedYear.value = value
    highlightedUrl.value = ''
}
const resetKey = ref(0)
/** 复用 VitePress 现有的全文搜索入口，不重复下载一份正文索引。 */
function openFullTextSearch(): void {
    document.querySelector<HTMLButtonElement>('.VPNavBarSearch .DocSearch-Button')?.click()
}
watch([selectedGroup, selectedCategory, query, selectedTag], syncUrl)
onMounted(() => { restore(); window.addEventListener('popstate', restore) })
onUnmounted(() => { window.removeEventListener('popstate', restore) })
</script>

<template>
    <div class="article-library">
        <aside class="library-sidebar" :aria-label="tr('技术分类')">
            <div class="library-sidebar__heading"><span>LIBRARY</span><strong>{{ tr('按方向探索') }}</strong></div>
            <nav class="library-groups" :aria-label="tr('选择文章大类')">
                <button type="button" class="blog-choice" :aria-pressed="!selectedGroup" @click="select('')"><svg class="library-group-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" /></svg><span>{{ tr('全部文章') }}</span><small>{{ posts.length }}</small></button>
                <button v-for="group in articleGroups" :key="group.id" type="button" class="blog-choice" :aria-pressed="selectedGroup === group.id" @click="select(group.id)"><svg class="library-group-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path :d="groupIcons[group.id]" /></svg><span>{{ tr(group.text) }}</span><small>{{ count(group.categories) }}</small></button>
            </nav>
            <p class="library-sidebar__hint">{{ tr('分类找方向，搜索找问题。') }}</p>
        </aside>
        <main class="library-content" :aria-label="`${title} · ${tr('文章浏览')}`">
            <div class="library-search" role="search" :aria-label="tr('筛选文章')">
                <input v-model="query" class="library-search__input" type="search" :aria-label="tr('搜索文章标题、摘要或标签')" :placeholder="tr('搜索标题、摘要或标签，多个关键词用空格分隔…')" />
                <select v-model="selectedTag" class="library-search__tag" :aria-label="tr('按知识标签筛选')">
                    <option value="">{{ tr('全部标签') }}</option>
                    <option v-if="selectedTag && !tagOptions.some(tag => tag.name === selectedTag)" :value="selectedTag">{{ selectedTag }}</option>
                    <option v-for="tag in tagOptions" :key="tag.name" :value="tag.name">{{ tag.name }} · {{ tag.count }}</option>
                </select>
                <button v-if="hasFilters" type="button" @click="resetFilters">{{ tr('清除筛选') }}</button>
                <button type="button" @click="openFullTextSearch">{{ tr('搜索正文') }} <span aria-hidden="true">↗</span></button>
            </div>
            <div v-if="(!selectedGroup || selectedGroup === 'ai') && (!selectedCategory || selectedCategory === 'rag') && !query && !selectedTag" class="library-reading-path">
                <a :href="ragStartUrl">{{ tr('RAG 实战：从最小实现到排障') }} <span aria-hidden="true">↗</span></a>
            </div>
            <ArticleNebula
                :posts="posts"
                :group="selectedGroup"
                :category="selectedCategory"
                :query="query"
                :tag="selectedTag"
                :year="selectedYear"
                @select="selectGroup"
                @year="selectYear"
                @preview="highlightedUrl = $event"
            />
            <BlogList fit-screen :title="title" :group="selectedGroup" :category="selectedCategory" :key="resetKey" :query="query" :tag="selectedTag" :year="selectedYear" :highlight="highlightedUrl" @update:year="selectYear">
                <template v-if="activeGroup" #toolbar>
                    <div class="library-toolbar-content">
                        <div class="library-topics" role="group" :aria-label="tr('选择具体专题')">
                            <button type="button" class="blog-choice" :aria-pressed="!selectedCategory" @click="select(selectedGroup)">{{ tr('全部') }}</button>
                            <div v-for="category in activeGroup.categories" :key="category" class="library-topic" :class="{ 'is-selected': selectedCategory === category }">
                                <button type="button" class="blog-choice" :aria-pressed="selectedCategory === category" @click="select(selectedGroup, category)">{{ tr(categoryLabels[category] || category) }}</button>
                                <a v-if="categoryHome(category)" class="library-topic__home" :href="withBase(categoryHome(category))" :aria-label="`${tr(categoryLabels[category] || category)} ${tr('专题首页')}`" :title="`${tr('打开')} ${tr(categoryLabels[category] || category)} ${tr('专题首页')}`"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
                            </div>
                        </div>
                        <div v-if="activeGroup.resources?.length" class="library-resources">
                            <a v-for="resource in activeGroup.resources" :key="resource.link" :href="withBase(resource.link)" :title="tr(resource.description)">{{ tr(resource.text) }} <span aria-hidden="true">↗</span></a>
                        </div>
                    </div>
                </template>
            </BlogList>
        </main>
    </div>
</template>

<style scoped>
.article-library {
    display: grid;
    grid-template-columns: 232px minmax(0, 1fr);
    width: 100%;
    max-width: var(--blog-page-max-width);
    margin: 0 auto;
    min-height: 0;
    flex: 1;

    & .library-sidebar { padding: 32px 20px 20px var(--blog-page-gutter); }
    & .library-sidebar__heading {
        display: grid; gap: 8px; margin-bottom: 24px; padding-inline: 12px;
        & > span { font: 11px/1.5 var(--vp-font-family-mono); letter-spacing: 1.5px; color: var(--blog-muted); }
        & > strong { font-size: 17px; font-weight: 600; }
    }
    & .library-groups {
        display: grid; gap: 6px;
        & button { display: flex; justify-content: space-between; align-items: center; gap: 10px; min-height: 48px; padding: 11px 12px; border-radius: 9px; text-align: left; font-size: 15px; line-height: 1.5; cursor: pointer; }
        & .library-group-icon { width: 18px; height: 18px; flex-shrink: 0; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
        & button > span { flex: 1; min-width: 0; white-space: normal; }
        & small { min-width: 26px; text-align: right; color: var(--blog-muted); font: 12px/1.5 var(--vp-font-family-mono); font-variant-numeric: tabular-nums; }
        & button[aria-pressed='true'] small { color: inherit; }
    }
    & .library-sidebar__hint { font-size: 12px; color: var(--blog-muted); margin: 24px 12px 0; line-height: 1.8; }
    & .library-content { display: flex; flex-direction: column; min-height: 0; min-width: 0; padding-top: 20px; }
    & .library-search {
        display: flex; align-items: center; flex-shrink: 0; flex-wrap: wrap; gap: 8px; padding: 0 var(--blog-page-gutter) 14px;
        & input, & select { min-width: 0; min-height: 42px; border: 1px solid var(--blog-border); border-radius: 8px; padding: 8px 12px; background: var(--blog-panel); color: var(--vp-c-text-1); font: inherit; font-size: 13px; }
        & input { flex: 1 1 260px; }
        & input::placeholder { color: var(--blog-muted); }
        & select { width: 170px; }
        & button { min-height: 42px; padding: 8px 12px; border: 1px solid var(--blog-border); border-radius: 8px; color: var(--vp-c-text-2); font-size: 13px; cursor: pointer; }
        & button:hover { color: var(--vp-c-brand-1); background: var(--blog-hover-bg); }
    }
    & .library-reading-path {
        flex-shrink: 0; margin: 0 var(--blog-page-gutter) 10px; font-size: 13px;
        & a { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; color: var(--vp-c-brand-1); }
        & a:hover { text-decoration: underline; }
    }
    & .library-toolbar-content { display: flex; flex-shrink: 0; align-items: center; gap: 16px; }
    & .library-topics {
        display: flex; gap: 6px; white-space: nowrap;
        & button { min-height: 34px; padding: 6px 12px; border-radius: 8px; font-size: 12px; cursor: pointer; }
    }
    & .library-topic {
        display: inline-flex; align-items: center; flex-shrink: 0; border: 1px solid var(--blog-border); border-radius: 8px; background: var(--blog-panel);
        & > button { border-radius: 7px 0 0 7px; font-size: 13px; }
        &.is-selected { border-color: var(--blog-selected-border); }
    }
    & .library-topic__home {
        display: inline-flex; align-items: center; justify-content: center; align-self: stretch; min-width: 32px; border-left: 1px solid var(--blog-border); border-radius: 0 7px 7px 0; color: var(--vp-c-brand-1); transition: background-color 160ms ease;
        &:hover { background: var(--vp-c-brand-soft); }
    }
    & .library-resources {
        display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto;
        & a { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; padding: 6px 10px; border-radius: 6px; color: var(--vp-c-brand-1); font-size: 12px; white-space: nowrap; transition: background-color 160ms ease; }
        & a:hover { background: var(--vp-c-brand-soft); }
    }
    @media (min-width: 900px) and (min-height: 640px) {
        grid-template-rows: minmax(0, 1fr);
        & .library-sidebar { overflow-y: auto; }
    }
    @media (max-width: 899px) {
        display: block;
        & .library-sidebar { padding: 16px var(--blog-page-gutter) 12px; border-bottom: 1px solid var(--blog-border); }
        & .library-sidebar__heading, & .library-sidebar__hint { display: none; }
        & .library-groups { display: flex; flex-wrap: wrap; gap: 6px; }
        & .library-groups button { min-height: 40px; gap: 8px; padding: 8px 10px; }
        & .library-groups small { min-width: 0; }
        & .library-content { padding-top: 12px; }
        & .library-content :deep(.blog-list) { padding: 0 var(--blog-page-gutter) 20px; }
    }
}
</style>
