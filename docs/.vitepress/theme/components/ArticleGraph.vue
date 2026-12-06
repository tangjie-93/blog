<template>
    <section class="article-graph" aria-label="全站文章脑图">
        <header class="article-graph__header">
            <div class="article-graph__heading"><p>CONNECTED KNOWLEDGE</p><h1>让知识，连接成网络<span>深空知识星系</span></h1></div>
            <div class="article-graph__filters">
                <ElInput v-model="query" class="article-graph__search" type="search" clearable aria-label="搜索文章、标签或分类" placeholder="搜索一个知识节点…" />
                <ElSelect v-model="category" :empty-values="[null, undefined]" class="article-graph__category" aria-label="筛选技术分类"><ElOption value="" label="全部技术分类" /><ElOption v-for="item in graph.categories" :key="item.id" :value="item.id" :label="`${item.label} · ${item.count}`" /></ElSelect>
                <button class="article-graph__list-toggle" type="button" :aria-expanded="listOpen" :aria-controls="listId" @click="listOpen = !listOpen"><svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M7 5h10M7 10h10M7 15h10M3 5h.1M3 10h.1M3 15h.1" /></svg>{{ listOpen ? '收起列表' : '文章列表' }}</button>
            </div>
        </header>
        <div class="article-graph__body" :class="{ 'has-list': listOpen }">
            <div class="article-graph__canvas">
                <div class="article-graph__canvas-top">
                    <div class="article-graph__legend" aria-label="节点图例"><span><i class="is-root" />知识中枢</span><span><i class="is-category" />技术分类</span><span><i class="is-article" />文章</span></div>
                    <p class="article-graph__count" role="status" aria-live="polite"><strong>{{ graph.articles.length }}</strong> 篇文章<span> / </span>{{ visibleCategories }} 个主题</p>
                </div>
                <NeuralNetwork ref="network" v-model:zoom="zoom" v-model:hovered="hovered" :graph="graph" :motion-paused="motionPaused" :show-labels="showLabels" @category="category = $event" />
                <div v-if="!graph.articles.length" class="article-graph__empty"><strong>暂时没有找到这个节点</strong><p>试试其他关键词，或回到全部主题。</p><button type="button" @click="clearFilters">重置筛选</button></div>
                <div class="article-graph__bottom">
                    <div class="article-graph__inspector"><span class="article-graph__inspector-mark" aria-hidden="true">{{ activeNode?.kind === 'article' ? '↗' : '⌘' }}</span><div><strong>{{ activeNode && activeNode.kind !== 'root' ? activeNode.label : '在知识的深空，找到你的下一站' }}</strong><p>{{ activeNode?.kind === 'article' ? `${categoryLabels[activeNode.category!] || activeNode.category} · 点击节点阅读完整文章` : activeNode?.kind === 'category' ? `${activeNode.count} 篇笔记 · 点击聚焦这个主题` : '每颗星都是一篇笔记 · 选择主题，点亮一片星域' }}</p></div></div>
                    <div class="article-graph__view-controls" aria-label="图谱视图控制"><button type="button" aria-label="缩小脑图" :disabled="zoom <= .5" @click="changeZoom(1 / 1.25)">−</button><span>{{ Math.round(zoom * 100) }}%</span><button type="button" aria-label="放大脑图" :disabled="zoom >= 4" @click="changeZoom(1.25)">＋</button><span class="article-graph__control-separator" /><button type="button" title="适应屏幕" aria-label="适应屏幕" @click="resetViewport">⤢</button><button type="button" :aria-pressed="motionPaused" :title="motionPaused ? '播放动画' : '暂停动画'" :aria-label="motionPaused ? '播放动画' : '暂停动画'" @click="motionPaused = !motionPaused">{{ motionPaused ? '▷' : 'Ⅱ' }}</button></div>
                </div>
                <div class="article-graph__utility"><span><span class="article-graph__desktop-help">鼠标拖动旋转 · 方向键微调 · Shift 平移 · 滚轮缩放</span><span class="article-graph__touch-help">单指拖动旋转 · 右上角箭头微调</span></span><button type="button" :aria-pressed="showLabels" @click="showLabels = !showLabels">{{ showLabels ? '隐藏文章标题' : '显示文章标题' }}</button><button v-if="query || category" type="button" @click="clearFilters">回到全部主题 ↗</button></div>
            </div>
            <aside v-show="listOpen" :id="listId" class="article-graph__results" aria-label="脑图中的文章">
                <header><div><p>EXPLORE NOTES</p><h2>{{ category ? categoryLabels[category] || category : '全部文章' }}</h2></div><button type="button" aria-label="关闭文章列表" @click="listOpen = false">×</button></header>
                <p class="article-graph__list-count">{{ graph.articles.length }} 篇笔记 · 可直接浏览和键盘导航</p>
                <ul><li v-for="post in graph.articles" :key="post.url"><a :href="withBase(post.url)" @mouseenter="hovered = `article:${post.url}`" @mouseleave="hovered = ''" @focus="hovered = `article:${post.url}`" @blur="hovered = ''"><span>{{ post.title }}</span><span aria-hidden="true">↗</span></a></li></ul>
            </aside>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { ElInput, ElSelect, ElOption } from 'element-plus'
import { useData, withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { createArticleGraph } from '../articleGraph'
import NeuralNetwork from './NeuralNetwork.vue'

const { theme } = useData()
const query = ref('')
const category = ref('')
const hovered = ref('')
const showLabels = ref(false)
const motionPaused = ref(false)
const listOpen = ref(false)
const listId = `graph-list-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
const network = ref<InstanceType<typeof NeuralNetwork> | null>(null)
const zoom = ref(1)
const categoryLabels = computed<Record<string, string>>(() => Object.fromEntries(
    Object.entries(theme.value.sidebar || {}).map(([path, groups]) => [
        path.split('/')[2], Array.isArray(groups) ? String(groups[0]?.text || '').replace(/ 专题$/, '') : path.split('/')[2],
    ]),
))
const graph = computed(() => createArticleGraph(posts, categoryLabels.value, query.value, category.value))
const visibleCategories = computed(() => graph.value.nodes.filter(node => node.kind === 'category').length)
const activeNode = computed(() => graph.value.nodes.find(node => node.id === hovered.value))
function changeZoom(factor: number): void { zoom.value = Math.max(.5, Math.min(4, zoom.value * factor)) }
function resetViewport(): void { zoom.value = 1; network.value?.reset() }
function clearFilters(): void { query.value = ''; category.value = ''; resetViewport() }
watch([query, category], () => { hovered.value = ''; resetViewport() })
</script>

<style scoped>
.article-graph {
    --graph-root: #e1efff; --graph-category: #8adcd5; --graph-article: #89b9f5;
    display: flex; flex-direction: column; height: calc(100dvh - var(--vp-nav-height) - var(--vp-layout-top-height, 0px)); padding: 24px var(--blog-page-gutter) 20px; gap: 12px;
}
.article-graph__header { display: flex; flex-shrink: 0; align-items: center; justify-content: space-between; gap: 20px; }
.article-graph__heading p { margin: 0 0 6px; font: 10px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; color: var(--vp-c-text-2); }
.article-graph__heading h1 { display: flex; align-items: center; gap: 14px; margin: 0; font-size: 23px; font-weight: 600; letter-spacing: -.5px; line-height: 1.5; }
.article-graph__heading h1 span { border: 1px solid var(--blog-border); border-radius: 4px; padding: 1px 6px; font-size: 10px; font-weight: 400; color: var(--vp-c-text-2); letter-spacing: .5px; }
.article-graph__filters { display: flex; gap: 10px; align-items: center; }
.article-graph__search { width: clamp(300px, 28vw, 420px); }
.article-graph__category { width: 175px; }
.article-graph :deep(.el-input__wrapper), .article-graph :deep(.el-select__wrapper) { min-height: 38px; background: var(--blog-panel); }
.article-graph button { cursor: pointer; color: var(--vp-c-text-1); }
.article-graph button:focus-visible { outline: 2px solid var(--vp-c-text-1); outline-offset: 3px; }
.article-graph__list-toggle { display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 38px; padding: 0 12px; border: 1px solid var(--blog-border); border-radius: 6px; font-size: 12px; background: var(--blog-panel); white-space: nowrap; }
.article-graph__list-toggle svg { fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; }
.article-graph__body { display: grid; grid-template-columns: minmax(0, 1fr); flex: 1; min-height: 0; border: 1px solid var(--blog-border); border-radius: 14px; overflow: hidden; background: var(--vp-c-bg); }
.article-graph__body.has-list { grid-template-columns: minmax(0, 1fr) 310px; }
.article-graph__canvas { --vp-c-text-1: #e1eafa; --vp-c-text-2: #8d9db8; --blog-border: #a2bee325; --blog-panel: #080e1bba; --vp-c-bg-soft: #19283e; position: relative; min-width: 0; min-height: 0; isolation: isolate; color: #e1eafa; background: radial-gradient(ellipse at 50% 45%, #0c14253d, transparent 65%), #02040b; overflow: hidden; }
.article-graph__canvas::after { content: ''; position: absolute; z-index: 1; inset: 0; pointer-events: none; box-shadow: inset 0 0 100px 30px #01030a80; }
.article-graph__canvas-top { position: absolute; z-index: 2; top: 20px; left: 22px; right: 22px; display: flex; align-items: center; justify-content: space-between; gap: 12px; pointer-events: none; }
.article-graph__legend { display: flex; gap: 18px; font-size: 11px; color: var(--vp-c-text-2); }
.article-graph__legend span { display: flex; align-items: center; gap: 7px; }
.article-graph__legend i { display: block; width: 6px; height: 6px; border-radius: 50%; background: var(--graph-article); box-shadow: 0 0 8px var(--graph-article); }
.article-graph__legend .is-root { background: var(--graph-root); width: 9px; height: 9px; box-shadow: 0 0 10px var(--graph-root); }
.article-graph__legend .is-category { background: var(--graph-category); width: 8px; height: 8px; box-shadow: 0 0 9px var(--graph-category); }
.article-graph__count { margin: 0; font: 11px/1.5 var(--vp-font-family-base); color: var(--vp-c-text-2); }
.article-graph__count strong { color: var(--vp-c-text-1); font: 15px/1 var(--vp-font-family-mono); }
.article-graph__count span { padding: 0 7px; color: #6c7b9f; }
.article-graph__bottom { position: absolute; z-index: 2; bottom: 45px; left: 22px; right: 22px; display: flex; justify-content: space-between; align-items: flex-end; gap: 20px; pointer-events: none; }
.article-graph__inspector { display: flex; gap: 12px; align-items: center; max-width: 520px; min-width: 0; padding: 10px 14px; background: var(--blog-panel); border: 1px solid var(--blog-border); border-radius: 9px; backdrop-filter: blur(12px); }
.article-graph__inspector-mark { font: 22px/1 var(--vp-font-family-mono); color: #6ce8d7; }
.article-graph__inspector > div { min-width: 0; }
.article-graph__inspector strong { display: block; font-size: 12px; font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.article-graph__inspector p { margin: 3px 0 0; font-size: 10px; color: var(--vp-c-text-2); line-height: 1.6; }
.article-graph__view-controls { display: flex; align-items: center; flex-shrink: 0; pointer-events: auto; padding: 4px; border: 1px solid var(--blog-border); border-radius: 8px; background: var(--blog-panel); }
.article-graph__view-controls button { width: 34px; height: 34px; border-radius: 4px; font-size: 19px; }
.article-graph__view-controls button:hover, .article-graph__view-controls button[aria-pressed='true'] { background: var(--vp-c-bg-soft); }
.article-graph__view-controls button:disabled { opacity: .3; cursor: default; }
.article-graph__view-controls > span:not(.article-graph__control-separator) { width: 40px; text-align: center; color: var(--vp-c-text-2); font: 10px var(--vp-font-family-mono); }
.article-graph__control-separator { width: 1px; height: 16px; margin: 0 4px; background: var(--blog-border); }
.article-graph__utility { position: absolute; z-index: 2; bottom: 14px; left: 22px; right: 22px; display: flex; align-items: center; gap: 16px; color: var(--vp-c-text-2); font-size: 10px; pointer-events: none; }
.article-graph__touch-help { display: none; }
@media (pointer: coarse) { .article-graph__desktop-help { display: none; } .article-graph__touch-help { display: inline; } }
.article-graph__utility button { font-size: 10px; color: var(--vp-c-text-2); text-decoration: underline; text-underline-offset: 3px; pointer-events: auto; }
.article-graph__utility button:last-child { margin-left: auto; }
.article-graph__empty { position: absolute; z-index: 2; inset: 30% 10% auto; text-align: center; font-size: 14px; }
.article-graph__empty p { color: var(--vp-c-text-2); font-size: 12px; }
.article-graph__empty button { border: 1px solid var(--blog-border); border-radius: 6px; padding: 6px 15px; font-size: 12px; }
.article-graph__results { display: flex; flex-direction: column; min-width: 0; min-height: 0; border-left: 1px solid var(--blog-border); background: var(--blog-panel); }
.article-graph__results > header { display: flex; justify-content: space-between; align-items: center; padding: 22px 18px 12px; }
.article-graph__results header p { margin: 0 0 6px; font: 9px var(--vp-font-family-mono); letter-spacing: 1.5px; color: var(--vp-c-text-2); }
.article-graph__results h2 { margin: 0; font-size: 17px; font-weight: 550; }
.article-graph__results header button { width: 32px; height: 32px; font-size: 23px; color: var(--vp-c-text-2); }
.article-graph__list-count { margin: 0; padding: 0 18px 14px; color: var(--vp-c-text-2); font-size: 11px; border-bottom: 1px solid var(--blog-border); }
.article-graph__results ul { flex: 1; min-height: 0; overflow: auto; list-style: none; margin: 0; padding: 8px; }
.article-graph__results li { margin: 0; border-bottom: 1px solid var(--blog-border); }
.article-graph__results a { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 11px 10px; border-radius: 6px; font-size: 12px; line-height: 1.7; text-decoration: none; color: var(--vp-c-text-2); }
.article-graph__results a:hover { background: var(--vp-c-bg-soft); color: var(--vp-c-text-1); }
.article-graph__results a > span:last-child { flex-shrink: 0; }
@media (max-width: 1100px) { .article-graph__heading h1 span { display: none; } .article-graph__heading h1 { font-size: 20px; } .article-graph__search { width: 230px; } .article-graph__category { width: 150px; } .article-graph__body.has-list { grid-template-columns: minmax(0, 1fr) 270px; } .article-graph__body.has-list .article-graph__inspector { display: none; } }
@media (max-width: 767px) {
    .article-graph { padding-top: 18px; }
    .article-graph__header { flex-direction: column; align-items: stretch; gap: 14px; }
    .article-graph__heading h1 { font-size: 21px; }
    .article-graph__filters { flex-wrap: wrap; gap: 8px; }
    .article-graph__search { width: 100%; }
    .article-graph__category { flex: 1; min-width: 0; }
    .article-graph__body, .article-graph__body.has-list { grid-template-columns: minmax(0, 1fr); }
    .article-graph__body.has-list { grid-template-rows: minmax(0, 1fr) minmax(0, 1fr); }
    .article-graph__canvas-top { top: 16px; left: 14px; right: 14px; align-items: flex-start; }
    .article-graph__legend { gap: 10px; font-size: 9px; }
    .article-graph__legend span { gap: 4px; }
    .article-graph__count { font-size: 9px; text-align: right; }
    .article-graph__count strong { font-size: 12px; }
    .article-graph__count span { padding: 0 3px; }
    .article-graph__bottom { left: 14px; right: 14px; bottom: 51px; flex-direction: column; gap: 12px; align-items: stretch; }
    .article-graph__inspector { max-width: 100%; padding: 9px 10px; }
    .article-graph__inspector p { font-size: 9px; }
    .article-graph__view-controls { align-self: flex-end; }
    .article-graph__body.has-list .article-graph__inspector { display: flex; }
    .article-graph__utility { left: 14px; right: 14px; bottom: 13px; gap: 8px; flex-wrap: wrap; font-size: 9px; }
    .article-graph__utility button { font-size: 9px; }
    .article-graph__results { border-left: 0; border-top: 1px solid var(--blog-border); }
    .article-graph__results ul { flex: auto; max-height: 360px; }
}
</style>
