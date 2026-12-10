<template>
    <div v-if="variant === 'band'" class="reading-band" aria-hidden="true"><i :style="{ transform: `scaleX(${progress})` }" /></div>
    <nav v-else-if="segments.length > 1" class="reading-ring" aria-hidden="true">
        <svg viewBox="0 0 120 120">
            <circle class="reading-ring__track" cx="60" cy="60" :r="(INNER + OUTER) / 2" />
            <path v-for="segment in segments" :key="segment.id" :d="segment.path" :stroke="segment.color" :stroke-width="segment.width" :opacity="segment.opacity" class="reading-ring__segment" @pointerenter="hovered = segment.id" @pointerleave="hovered = ''" @click="jump(segment)">
                <title>{{ segment.title }}</title>
            </path>
        </svg>
        <span class="reading-ring__hub"><b>{{ percent }}<i>%</i></b><small>已读</small></span>
    </nav>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData } from 'vitepress'

defineProps<{ variant: 'band' | 'ring' }>()

const INNER = 38
const OUTER = 52
const GAP = 2.4
const HUE_START = 172
const HUE_SPAN = 100

const { page } = useData()
const sections = ref<{ id: string; title: string; top: number; span: number }[]>([])
const activeIndex = ref(0)
const hovered = ref('')
const progress = ref(0)

const percent = computed(() => `${Math.round(progress.value * 100)}`)
const segments = computed(() => {
    const total = sections.value.reduce((sum, section) => sum + section.span, 0) || 1
    const count = sections.value.length
    let cursor = -90
    return sections.value.map((section, index) => {
        const sweep = Math.max(6, (section.span / total) * 360) - GAP
        const start = cursor
        cursor += sweep + GAP
        const color = `hsl(${HUE_START + (HUE_SPAN * index) / Math.max(1, count - 1)}, 76%, ${index === activeIndex.value ? 66 : 56}%)`
        return {
            id: section.id,
            title: section.title,
            color,
            path: arc(start, start + sweep),
            width: index === activeIndex.value ? 13 : 9,
            opacity: activeIndex.value === index || hovered.value === section.id ? 1 : .42,
        }
    })
})

/** 生成环形扇区路径：外弧正向、内弧反向闭合。 */
function arc(from: number, to: number): string {
    const point = (angle: number, radius: number) => {
        const rad = (angle * Math.PI) / 180
        return `${(60 + Math.cos(rad) * radius).toFixed(2)} ${(60 + Math.sin(rad) * radius).toFixed(2)}`
    }
    const large = to - from > 180 ? 1 : 0
    return `M ${point(from, OUTER)} A ${OUTER} ${OUTER} 0 ${large} 1 ${point(to, OUTER)} L ${point(to, INNER)} A ${INNER} ${INNER} 0 ${large} 0 ${point(from, INNER)} Z`
}

/** 收集正文 h2 的绝对位置与高度，用来分配扇区弧长并定位当前章节。 */
function scan(): void {
    const doc = document.querySelector<HTMLElement>('.vp-doc')
    if (!doc) { sections.value = []; return }
    const scroll = window.scrollY
    const headings = [...doc.querySelectorAll<HTMLElement>('h2[id]')]
    const bottom = doc.getBoundingClientRect().bottom + scroll
    sections.value = headings.map((heading, index) => {
        const top = heading.getBoundingClientRect().top + scroll
        const next = headings[index + 1]
        const end = next ? next.getBoundingClientRect().top + scroll : bottom
        return { id: heading.id, title: heading.textContent?.trim() || `第 ${index + 1} 节`, top, span: Math.max(24, end - top) }
    })
    settle()
}

/** 按阅读线（视口 32% 处）判定当前章节，并按正文首尾锚点换算整体进度。 */
function settle(): void {
    const doc = document.querySelector<HTMLElement>('.vp-doc')
    if (!doc) return
    const height = doc.offsetHeight
    const scroll = window.scrollY
    const docTop = doc.getBoundingClientRect().top + scroll
    const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vp-nav-height')) || 64
    // 从正文顶到导航栏下方算 0%，正文底对齐视口底算 100%，首屏不会凭空显示已读。
    progress.value = Math.max(0, Math.min(1, (scroll - docTop + nav) / Math.max(1, height + nav - window.innerHeight)))
    const line = scroll + window.innerHeight * .32
    const index = sections.value.findLastIndex(section => section.top <= line)
    activeIndex.value = Math.max(0, index)
}

function jump(segment: { id: string; top?: number }): void {
    const target = document.getElementById(segment.id)
    if (!target) return
    window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - 88, behavior: 'smooth' })
}

let frame = 0
let observer: ResizeObserver | undefined
function onScroll(): void {
    if (frame) return
    frame = requestAnimationFrame(() => {
        frame = 0
        settle()
    })
}

onMounted(async () => {
    await nextTick()
    scan()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', scan)
    const doc = document.querySelector('.vp-doc')
    if (doc && typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(() => scan())
        observer.observe(doc)
    }
})

onBeforeUnmount(() => {
    if (frame) cancelAnimationFrame(frame)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', scan)
    observer?.disconnect()
})

// 站内换页时正文被替换，需要重新收集章节。
watch(() => page.value.relativePath, async () => {
    await nextTick()
    scan()
})
</script>

<style scoped>
.reading-band {
    position: fixed;
    left: 0;
    right: 0;
    top: var(--vp-nav-height);
    z-index: 25;
    height: 2px;
    pointer-events: none;
    & i {
        display: block;
        height: 100%;
        transform-origin: 0 50%;
        background: linear-gradient(90deg, var(--vp-c-brand-1), #6ea8ff 55%, #9d8cff);
        box-shadow: 0 0 12px rgba(88, 229, 203, .55);
        will-change: transform;
    }
}

.reading-ring {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    max-width: 168px;
    margin: 0 auto 14px;
    aspect-ratio: 1;
    & svg { display: block; width: 100%; height: 100%; overflow: visible; }
    & .reading-ring__track { fill: none; stroke: var(--blog-border); stroke-width: 1; stroke-dasharray: 2 5; }
    & .reading-ring__segment { fill: none; stroke-linecap: butt; cursor: pointer; transition: opacity 180ms ease, stroke-width 180ms ease; }
    & .reading-ring__hub {
        position: absolute;
        inset: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 1px;
        pointer-events: none;
        & b { color: var(--vp-c-text-1); font: 600 20px var(--vp-font-family-mono); }
        & small { color: var(--blog-muted); font-size: 10px; letter-spacing: .6px; }
    }
}

/* 打印时进度只是阅读状态，不该进纸面。 */
@media print {
    .reading-band,
    .reading-ring {
        display: none !important;
    }
}
</style>
