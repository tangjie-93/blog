<template>
    <main class="tag-index" :aria-label="tr('标签索引')">
        <header class="tag-index__header">
            <div class="tag-index__identity">
                <span class="tag-index__core" aria-hidden="true"><i></i><i></i><b>✳</b></span>
                <div><h1>{{ tr('标签') }}<span class="tag-index__cursor" aria-hidden="true">_</span></h1><p>{{ catalog.entries.length }} {{ tr('个标签，连接你的下一次探索') }}</p></div>
            </div>
            <ElInput v-model="query" type="search" clearable :aria-label="tr('搜索标签')" :placeholder="tr('查找标签…')"><template #prefix><svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" stroke-width="1.5"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></template></ElInput>
        </header>
        <div class="tag-index__body">
            <TagGalaxy class="tag-index__galaxy" :entries="catalog.entries" :visible="visibleTagNames" :active="selectedTag" :focused="hoveredTag" :links="links" @select="selectTag" @hover="onGalaxyHover" />
            <template v-if="!selectedTag">
                <div class="tag-index__groups">
                    <section v-for="group in visibleGroups" :key="group.id" class="tag-index__group" :aria-label="tr(group.label)">
                        <div class="tag-index__group-label"><span class="tag-index__group-symbol" aria-hidden="true">{{ groupSymbols[group.id] || '◇' }}</span><h2>{{ tr(group.label) }}</h2><span class="tag-index__group-code" aria-hidden="true">{{ groupCodes[group.id] || 'INDEX' }}</span></div>
                        <div class="tag-index__tags"><button v-for="tag in group.entries" :key="tag.name" type="button" :class="{ 'is-linked': hoveredTag === tag.name }" :data-tag="tag.name" :aria-label="isEn ? `${tag.name}, ${tag.count} articles` : `${tag.name}，${tag.count} 篇文章`" @pointerenter="hoveredTag = tag.name" @pointerleave="hoveredTag = ''" @focus="hoveredTag = tag.name" @blur="hoveredTag = ''" @click="selectTag(tag.name)"><span class="tag-index__tag-mark" aria-hidden="true">#</span><span>{{ tag.name }}</span><small>{{ tag.count }}</small></button></div>
                    </section>
                </div>
                <p v-if="!visibleGroups.length" class="tag-index__empty" role="status">{{ tr('没有匹配的标签，试试其他关键词。') }}</p>
            </template>
            <section v-else class="tag-index__results" :aria-label="tr('标签相关文章')">
                <div v-if="relatedTags.length" class="tag-index__related">
                    <span class="tag-index__related-label">{{ tr('常一起出现') }}</span>
                    <button v-for="item in relatedTags" :key="item.name" type="button" :aria-label="isEn ? `${item.name}, co-occurs in ${item.weight} articles` : `${item.name}，与本标签共同出现在 ${item.weight} 篇`" @click="selectTag(item.name)">{{ item.name }}<small>{{ item.weight }}</small></button>
                </div>
                <div class="tag-index__result-heading"><button type="button" @click="selectedTag = ''">← {{ tr('全部标签') }}</button><h2>{{ selectedTag }} <small>{{ matchingPosts.length }} {{ isEn ? 'articles' : '篇' }}</small></h2></div>
                <ul><li v-for="post in matchingPosts" :key="post.url"><a :href="withBase(post.url)"><span>{{ post.title }}</span><time v-if="post.date" :datetime="post.date">{{ post.date }}</time><span class="tag-index__arrow" aria-hidden="true">↗</span></a></li></ul>
            </section>
        </div>
    </main>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { ElInput } from 'element-plus'
import { withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { createTagCatalog, createTagCooccurrence, normalizeTag } from '../tags'
import { filterPosts } from '../blog'
import { useI18n } from '../i18n'

const { isEn, tr } = useI18n()

/** 三维星系按需加载，three.js 只在标签页进入时下载。 */
const TagGalaxy = defineAsyncComponent(() => import('./TagGalaxy.vue'))

const groupSymbols: Record<string, string> = { frontend: '{ }', ai: '✳', backend: '>_', engineering: '⌘', foundations: 'ƒ', practice: '↗' }
const groupCodes: Record<string, string> = { frontend: 'INTERFACE', ai: 'INTELLIGENCE', backend: 'DATA LAYER', engineering: 'SYSTEMS', foundations: 'LOGIC', practice: 'EXPLORATION' }
const query = ref('')
const selectedTag = ref('')
/** 星系与下方索引共用的悬停标签，用来让上下两块互相高亮。 */
const hoveredTag = ref('')
const catalog = computed(() => createTagCatalog(posts))
/** 共现关系只依赖静态文章集合，算一次即可。 */
const cooccurrence = computed(() => createTagCooccurrence(posts))
const links = computed(() => cooccurrence.value.links)
const relatedTags = computed(() => cooccurrence.value.neighbors[selectedTag.value]?.slice(0, 5) ?? [])
const visibleGroups = computed(() => {
    const keyword = query.value.trim().toLocaleLowerCase()
    const canonical = normalizeTag(query.value).toLocaleLowerCase()
    return catalog.value.groups.map(group => ({ ...group, entries: group.entries.filter(tag => !keyword || tag.name.toLocaleLowerCase().includes(keyword) || !!canonical && tag.name.toLocaleLowerCase().includes(canonical)) })).filter(group => group.entries.length)
})
const visibleTags = computed(() => {
    const seen = new Set<string>()
    return visibleGroups.value.flatMap(group => group.entries).filter(entry => {
        if (seen.has(entry.name)) return false
        seen.add(entry.name)
        return true
    })
})
const visibleTagNames = computed(() => visibleTags.value.map(entry => entry.name))
const matchingPosts = computed(() => {
    const seen = new Set<string>()
    return filterPosts(posts, { tag: selectedTag.value }).filter(post => {
        if (seen.has(post.url)) return false
        seen.add(post.url)
        return true
    })
})
/** 星系悬停时同步高亮右侧索引，并把目标胶囊滚进可视区域。 */
function onGalaxyHover(name: string): void {
    hoveredTag.value = name
    if (!name) return
    const chip = [...document.querySelectorAll<HTMLElement>('.tag-index__tags button')].find(element => element.dataset.tag === name)
    chip?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}
function selectTag(name: string): void { hoveredTag.value = ''; selectedTag.value = name }
watch(query, () => { selectedTag.value = '' })
</script>

<style scoped>
.tag-index {
    --tag-line: color-mix(in srgb, var(--vp-c-brand-1) 24%, var(--blog-border));
    --tag-glow: color-mix(in srgb, var(--vp-c-brand-1) 12%, transparent);
    position: relative; width: 100%; max-width: var(--blog-page-max-width); margin: 0 auto; padding: 20px var(--blog-page-gutter) 24px; color: var(--vp-c-text-1);
}
.tag-index__header { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 24px; padding: 4px 0 18px; border-bottom: 1px solid var(--tag-line); }
.tag-index__header::after { content: ''; position: absolute; bottom: -1px; left: 0; width: 120px; height: 2px; background: linear-gradient(90deg, var(--vp-c-brand-1), transparent); box-shadow: 0 0 18px var(--tag-glow); pointer-events: none; }
.tag-index__identity { display: flex; align-items: center; gap: 18px; }
.tag-index__identity h1 { margin: 0; font-size: 26px; line-height: 1.4; font-weight: 600; letter-spacing: 1px; }
.tag-index__identity p { margin: 5px 0 0; color: var(--vp-c-text-2); font-size: 12px; }
.tag-index__cursor { color: var(--vp-c-brand-1); margin-left: 5px; }
.tag-index__core { position: relative; display: grid; place-items: center; flex-shrink: 0; width: 52px; height: 52px; border: 1px solid var(--tag-line); border-radius: 14px; background: radial-gradient(circle, var(--tag-glow), transparent 75%); color: var(--vp-c-brand-1); }
.tag-index__core b { font-size: 27px; font-weight: 400; line-height: 1; }
.tag-index__core i { position: absolute; inset: 7px; border: 1px solid var(--tag-line); border-radius: 50%; }
.tag-index__core i:nth-child(2) { inset: -4px; border: 1px solid transparent; border-top-color: var(--vp-c-brand-1); border-bottom-color: var(--vp-c-brand-1); border-radius: 17px; opacity: .65; animation: tag-orbit 24s linear infinite; }
.tag-index__header .el-input { width: 280px; flex-shrink: 0; }
.tag-index__header :deep(.el-input__wrapper) { min-height: 40px; border-radius: 6px; background: var(--blog-panel); }
.tag-index__header :deep(.el-input__prefix) { color: var(--vp-c-brand-1); }
.tag-index__body { position: relative; margin-top: 16px; border: 1px solid var(--tag-line); border-radius: 10px; background: color-mix(in srgb, var(--blog-panel) 88%, transparent); overflow: hidden; }
.tag-index__galaxy { margin-top: 0; }
.tag-index__galaxy :deep(.tag-galaxy__stage) { height: clamp(300px, 42vh, 440px); border: 0; border-radius: 0; }
.tag-index__groups { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding: 14px 16px; border-top: 1px solid var(--tag-line); background: color-mix(in srgb, var(--blog-panel) 88%, transparent); }
.tag-index__group { display: contents; }
.tag-index__group-label { display: inline-flex; align-items: center; gap: 6px; margin-left: 10px; padding: 3px 9px 3px 7px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 30%, var(--blog-border)); border-radius: 10px; background: color-mix(in srgb, var(--vp-c-brand-1) 8%, var(--blog-panel)); }
.tag-index__group:first-child .tag-index__group-label { margin-left: 0; }
.tag-index__group-symbol { display: grid; place-items: center; width: 20px; height: 20px; color: var(--vp-c-brand-1); font: 12px/1 var(--vp-font-family-mono); }
.tag-index__group h2 { margin: 0; font-size: 12px; font-weight: 600; color: var(--vp-c-text-1); line-height: 1.7; }
.tag-index__group-code { display: none; }
.tag-index__tags { display: contents; }
.tag-index__tags button { position: relative; display: inline-flex; align-items: center; gap: 8px; min-height: 32px; padding: 4px 10px; border: 1px solid var(--blog-border); border-radius: 12px; background: var(--blog-panel); color: var(--vp-c-text-1); font-size: 12.5px; line-height: 1.6; cursor: pointer; transition: background .18s, border-color .18s, box-shadow .18s; }
.tag-index__tags button:hover, .tag-index__tags button:focus-visible, .tag-index__tags button.is-linked { background: color-mix(in srgb, var(--vp-c-brand-1) 7%, var(--blog-panel)); border-color: var(--vp-c-brand-1); box-shadow: 0 0 15px var(--tag-glow), inset 0 0 12px var(--tag-glow); }
.tag-index__tags button.is-linked::after { opacity: 1; }
.tag-index__tags button::after { content: ''; position: absolute; top: -1px; right: -1px; width: 5px; height: 5px; border-top: 1px solid var(--vp-c-brand-1); border-right: 1px solid var(--vp-c-brand-1); border-radius: 0 11px 0 0; opacity: 0; transition: opacity .18s; }
.tag-index__tags button:hover::after, .tag-index__tags button:focus-visible::after { opacity: 1; }
.tag-index__tag-mark { color: var(--vp-c-brand-1); font: 11px/1 var(--vp-font-family-mono); opacity: .75; }
.tag-index__tags small { padding-left: 8px; border-left: 1px solid var(--blog-border); color: var(--vp-c-text-2); font: 10px/1 var(--vp-font-family-mono); font-variant-numeric: tabular-nums; }
@keyframes tag-orbit { to { transform: rotate(360deg); } }
.tag-index__related { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 18px 0 4px; border-bottom: 1px solid var(--blog-border); }
.tag-index__related-label { margin-right: 2px; color: var(--vp-c-text-2); font: 10px/1.5 var(--vp-font-family-mono); letter-spacing: 1.4px; }
.tag-index__related button { display: inline-flex; align-items: center; gap: 7px; padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 30%, var(--blog-border)); border-radius: 999px; background: color-mix(in srgb, var(--vp-c-brand-1) 8%, var(--blog-panel)); color: var(--vp-c-text-1); font-size: 12px; line-height: 1.6; cursor: pointer; transition: border-color .18s, box-shadow .18s; }
.tag-index__related button:hover, .tag-index__related button:focus-visible { border-color: var(--vp-c-brand-1); box-shadow: 0 0 14px var(--tag-glow); }
.tag-index__related button small { color: var(--vp-c-brand-1); font: 10px/1 var(--vp-font-family-mono); font-variant-numeric: tabular-nums; }
.tag-index__empty { padding: 50px 0; color: var(--vp-c-text-2); font-size: 14px; text-align: center; }
.tag-index__result-heading { display: flex; align-items: baseline; gap: 24px; padding: 24px 0 18px; }
.tag-index__result-heading button { color: var(--vp-c-text-2); font-size: 12px; cursor: pointer; }
.tag-index__result-heading h2 { margin: 0; font-size: 20px; font-weight: 550; }
.tag-index__result-heading small { margin-left: 8px; color: var(--vp-c-text-2); font-size: 12px; font-weight: 400; }
.tag-index__results { padding: 0 20px 20px; }
.tag-index__results ul { margin: 0; padding: 0; list-style: none; }
.tag-index__results li { border-bottom: 1px solid var(--blog-border); }
.tag-index__results a { display: flex; align-items: baseline; gap: 20px; padding: 15px 4px; color: var(--vp-c-text-1); text-decoration: none; font-size: 14px; line-height: 1.7; }
.tag-index__results a:hover { color: var(--vp-c-brand-1); }
.tag-index__results a > span:first-child { flex: 1; min-width: 0; }
.tag-index__results time { flex-shrink: 0; color: var(--vp-c-text-2); font: 11px var(--vp-font-family-mono); }
.tag-index__arrow { color: var(--vp-c-text-2); font-size: 12px; }
@media (min-width: 900px) {
    .tag-index { display: flex; flex-direction: column; height: calc(100dvh - var(--vp-nav-height) - var(--vp-layout-top-height, 0px)); }
    .tag-index__header { flex: 0 0 auto; }
    .tag-index__body { display: grid; flex: 1; min-height: 0; grid-template-columns: minmax(0, 1fr) clamp(320px, 30vw, 460px); }
    .tag-index__galaxy { position: relative; min-height: 0; }
    /* 星图铺满所在列，用绝对定位而不是百分比高度，避免整页锁死视口高。 */
    .tag-index__galaxy :deep(.tag-galaxy__stage) { position: absolute; inset: 0; height: auto; }
    .tag-index__groups, .tag-index__results { overflow-y: auto; overscroll-behavior: contain; border-top: 0; border-left: 1px solid var(--tag-line); align-content: flex-start; scrollbar-width: none; }
    .tag-index__groups::-webkit-scrollbar, .tag-index__results::-webkit-scrollbar { display: none; }
    .tag-index__groups { display: block; padding: 14px 16px; }
    .tag-index__group { display: block; }
    .tag-index__group + .tag-index__group { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--blog-border); }
    .tag-index__group-label { margin: 0 0 9px; }
    .tag-index__tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .tag-index__results { padding: 0 18px 18px; }
    .tag-index__empty { grid-column: 1 / -1; }
}

/* 矮屏笔记本：整页仍然一屏铺满，只把内边距、标签高度和星图下限收紧一档。 */
@media (min-width: 900px) and (max-height: 850px) {
    .tag-index { padding-block: 12px 16px; }
    .tag-index__header { padding-bottom: 12px; }
    .tag-index__core { width: 44px; height: 44px; }
    .tag-index__core b { font-size: 23px; }
    .tag-index__galaxy :deep(.tag-galaxy__stage) { min-height: 240px; }
    .tag-index__groups { padding: 10px 14px; }
    .tag-index__group + .tag-index__group { margin-top: 10px; padding-top: 10px; }
    .tag-index__group-label { margin-bottom: 7px; }
    .tag-index__tags button { min-height: 28px; padding: 2px 8px; }
    .tag-index__results { padding: 0 16px 14px; }
    .tag-index__related { padding-top: 14px; }
    .tag-index__result-heading { padding: 16px 0 12px; }
    .tag-index__results a { padding: 11px 4px; }
}
@media (max-width: 767px) {
    .tag-index { padding-top: 22px; }
    .tag-index__header { align-items: stretch; flex-direction: column; gap: 16px; padding-bottom: 20px; }
    .tag-index__identity { gap: 14px; }
    .tag-index__identity h1 { font-size: 24px; }
    .tag-index__identity p { font-size: 12px; }
    .tag-index__core { width: 44px; height: 44px; }
    .tag-index__header .el-input { width: 100%; }
    .tag-index__groups { gap: 6px; padding: 16px 14px; }
    .tag-index__group-label { margin-left: 6px; }
    .tag-index__group-symbol { width: 18px; height: 18px; }
    .tag-index__tags button { min-height: 34px; gap: 7px; padding: 5px 9px; font-size: 12px; }
    .tag-index__results a { flex-wrap: wrap; gap: 5px 12px; }
    .tag-index__results a > span:first-child { flex-basis: 100%; }
    .tag-index__result-heading { gap: 18px; }
}
@media (prefers-reduced-motion: reduce) {
    .tag-index__core i:nth-child(2) { animation: none; }
    .tag-index__tags button, .tag-index__tags button::after { transition: none; }
}
@media (max-width: 640px) {
    .tag-index__galaxy { display: none; }
}
</style>
