<script setup lang="ts">
import type { ArticleConnectionsProps } from '../../../../src/types/blog'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { articleTagLink, relatedArticles } from '../articleDiscovery'
import { categoryLabels, postCategory } from '../../articleTaxonomy.mjs'
import type { RelationOrbHandle } from '../three/relationOrb'

const props = defineProps<ArticleConnectionsProps>()
const related = computed(() => relatedArticles(posts, props.post, 6))
const category = computed(() => categoryLabels[postCategory(props.post.url)] || postCategory(props.post.url))

const section = ref<HTMLElement | null>(null)
const orbCanvas = ref<HTMLCanvasElement | null>(null)
let orb: RelationOrbHandle | null = null
let disposed = false
let scheduled = 0

/** 三维星点与右侧列表共用同一高亮状态，悬停任意一侧都可定位。 */
function highlightRow(url: string | null): void {
    section.value?.querySelectorAll<HTMLElement>('li[data-url]').forEach(item => {
        item.classList.toggle('is-orb-active', !!url && item.dataset.url === url)
    })
}

/**
 * 关系球在文末，只有接近视口时才下载 three.js，避免每篇文章首屏都付出三维开销。
 * 用位置判断而非 IntersectionObserver，跳到页尾或锚点跳转也能正确触发。
 */
function mountIfNear(): void {
    const canvas = orbCanvas.value
    if (disposed || orb || !canvas) return
    const rect = canvas.getBoundingClientRect()
    if (rect.height === 0 || rect.top > window.innerHeight + 240) return
    const nodes = related.value.map(item => ({
        url: item.post.url,
        strength: item.sharedTags.length,
        shared: item.sharedTags.length > 0,
    }))
    if (!nodes.length) return
    void import('../three/relationOrb').then(({ mountRelationOrb }) => {
        if (disposed || orb || !canvas) return
        orb = mountRelationOrb(canvas, nodes, highlightRow)
        section.value?.querySelectorAll<HTMLElement>('li[data-url]').forEach(item => {
            item.addEventListener('pointerenter', () => orb?.highlight(item.dataset.url ?? null))
            item.addEventListener('pointerleave', () => orb?.highlight(null))
        })
    })
}

function onScroll(): void {
    if (scheduled) return
    scheduled = window.requestAnimationFrame(() => { scheduled = 0; mountIfNear() })
}

onMounted(() => {
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })
    scheduled = window.requestAnimationFrame(() => { scheduled = 0; mountIfNear() })
})

onBeforeUnmount(() => {
    disposed = true
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onScroll)
    if (scheduled) window.cancelAnimationFrame(scheduled)
    orb?.dispose()
    orb = null
})
</script>

<template>
    <section ref="section" class="article-connections" aria-label="关联阅读">
        <nav v-if="post.tags.length" class="article-connections__tags" aria-label="按本文标签找文章">
            <span>继续探索</span>
            <a v-for="tag in post.tags" :key="tag" :href="withBase(articleTagLink(tag))">{{ tag }}</a>
        </nav>
        <template v-if="related.length">
            <h2>关联阅读</h2>
            <p class="article-connections__hint">按共同标签与所属专题整理，沿着当前问题继续阅读。</p>
            <div class="article-connections__body">
                <div class="article-connections__orb" aria-hidden="true">
                    <canvas ref="orbCanvas" />
                    <span class="article-connections__orb-hud">RELATION FIELD <b>3D</b></span>
                    <span class="article-connections__orb-hint">中心为本文 · 拖拽旋转 · 悬停下方条目可定位</span>
                </div>
                <ul class="article-connections__list">
                    <li v-for="item in related" :key="item.post.url" :data-url="item.post.url">
                        <a class="article-connections__link" :href="withBase(item.post.url)">
                            <strong>{{ item.post.title }}</strong>
                            <span class="article-connections__reason">{{ item.sharedTags.length ? `共同标签：${item.sharedTags.join(' · ')}` : `同一专题：${category}` }}</span>
                            <span v-if="item.post.note" class="article-connections__note">{{ item.post.note }}</span>
                        </a>
                    </li>
                </ul>
            </div>
        </template>
        <a class="article-connections__back" :href="withBase('/articles/')">返回文章库，查找其他主题 →</a>
    </section>
</template>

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
    & .article-connections__body { display: grid; gap: 12px; }
    & .article-connections__orb {
        position: relative;
        height: clamp(210px, 30vh, 268px);
        overflow: hidden;
        border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 24%, var(--blog-border));
        border-radius: 10px;
        background: radial-gradient(ellipse at 50% 48%, rgba(24, 62, 82, .5), transparent 68%), linear-gradient(155deg, #061019, #03080f 62%, #050d16);
    }
    & .article-connections__orb canvas { display: block; width: 100%; height: 100%; cursor: grab; }
    & .article-connections__orb canvas:active { cursor: grabbing; }
    & .article-connections__orb-hud { position: absolute; top: 9px; left: 12px; color: #7fa4bb; font: 8px/1.5 var(--vp-font-family-mono); letter-spacing: 1.6px; pointer-events: none; }
    & .article-connections__orb-hud b { margin-left: 4px; padding: 1px 4px; border: 1px solid #7182d044; border-radius: 3px; color: #a5b4fc; font-weight: 400; }
    & .article-connections__orb-hint { position: absolute; left: 12px; bottom: 9px; color: #6d879b; font-size: 9px; line-height: 1.5; pointer-events: none; }
    & .article-connections__list li.is-orb-active .article-connections__link { border-color: color-mix(in srgb, var(--vp-c-brand-1) 55%, var(--blog-border)); background: var(--blog-hover-bg); }
    & .article-connections__list li { min-width: 0; }
    & .article-connections__link { display: flex; flex-direction: column; gap: 8px; height: 100%; padding: 16px; border: 1px solid var(--blog-border); border-radius: 9px; background: var(--blog-panel); overflow-wrap: anywhere; transition: background-color 160ms ease, border-color 160ms ease; }
    & .article-connections__link:hover, & .article-connections__tags a:hover { background: var(--blog-hover-bg); border-color: var(--blog-border-hover); }
    & strong { font-size: 14px; line-height: 1.7; font-weight: 600; }
    & .article-connections__reason { color: var(--vp-c-brand-1); font-size: 12px; line-height: 1.7; }
    & .article-connections__note { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.8; }
    & .article-connections__back { display: inline-block; margin-top: 18px; color: var(--vp-c-brand-1); font-size: 13px; line-height: 1.8; }
    @media (max-width: 767px) {
        & .article-connections__orb { display: none; }
    }
    @media (max-width: 599px) {
        & .article-connections__list { grid-template-columns: minmax(0, 1fr); }
    }
    @media (prefers-reduced-motion: reduce) {
        & .article-connections__link { transition: none; }
    }
}
</style>
