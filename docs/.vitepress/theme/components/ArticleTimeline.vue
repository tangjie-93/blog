<template>
    <main class="timeline-page">
        <header class="timeline-page__head">
            <div class="timeline-page__identity">
                <p>CHRONICLE / CONSTELLATION</p>
                <h1>时间线<span aria-hidden="true">星轨</span></h1>
                <p class="timeline-page__summary">{{ total }} 篇笔记 · 跨越 {{ chapters.length }} 个年份<template v-if="latest"> · 最近更新 {{ latest }}</template></p>
            </div>
            <nav class="timeline-page__years" aria-label="按年份定位归档">
                <button v-for="item in chapters" :key="item.year" type="button" :class="{ 'is-active': activeYear === item.year }" :aria-current="activeYear === item.year ? 'true' : undefined" @click="scrollToYear(item.year)">{{ item.year }}<small>{{ item.count }}</small></button>
            </nav>
        </header>

        <div class="timeline-story">
            <section class="timeline-rail" aria-label="文章时间星座">
                <div class="timeline-rail__stage" :class="{ 'is-ready': ready }">
                    <canvas :key="canvasKey" ref="canvas" aria-hidden="true" />
                    <p class="timeline-rail__signature" aria-hidden="true"><span />CONSTELLATION <b>SCROLL</b></p>
                    <div class="timeline-rail__years">
                        <button v-for="anchor in anchors" :key="anchor.year" type="button" :ref="element => setAnchor(anchor.year, element)" :class="{ 'is-active': activeYear === anchor.year }" :aria-label="`定位到 ${anchor.year} 年归档`" @click="scrollToYear(anchor.year)">{{ anchor.year }}</button>
                    </div>
                    <div class="timeline-rail__readout" aria-hidden="true">
                        <p class="timeline-rail__chapter">CH. {{ pad(activeIndex + 1) }}<span>/ {{ pad(chapters.length) }}</span></p>
                        <p class="timeline-rail__year">{{ activeYear }}</p>
                        <p class="timeline-rail__count">{{ activeCount }} 篇笔记</p>
                        <span class="timeline-rail__bar"><i :style="{ transform: `scaleX(${progress})` }" /></span>
                    </div>
                    <p class="timeline-rail__hint">滚动推进时间 · 点击年份定位归档</p>
                    <p v-if="unavailable" class="timeline-rail__fallback" role="status">当前浏览器无法绘制三维星轨，可直接使用下方的年份归档。</p>
                </div>
            </section>

            <ol class="timeline-list" aria-label="按年份归档的文章">
                <li v-for="(item, index) in chapters" :id="`timeline-year-${item.year}`" :key="item.year" :ref="element => setSection(item.year, element)" class="timeline-list__year" :class="{ 'is-active': activeYear === item.year }">
                    <header>
                        <h2>{{ item.year }}</h2>
                        <span>{{ item.count }} 篇</span>
                        <span class="timeline-list__code" aria-hidden="true">CH.{{ pad(index + 1) }}</span>
                    </header>
                    <section v-for="month in item.months" :key="month.month" class="timeline-list__month">
                        <h3>{{ item.year }} / {{ pad(month.month) }}</h3>
                        <ul>
                            <li v-for="post in month.posts" :key="post.url">
                                <a :href="withBase(post.url)">
                                    <span class="timeline-list__title">{{ post.title }}</span>
                                    <span class="timeline-list__meta"><template v-for="tag in post.tags.slice(0, 2)" :key="tag"><span class="timeline-list__tag">{{ tag }}</span></template><time :datetime="post.date">{{ post.date }}</time><span aria-hidden="true">↗</span></span>
                                </a>
                            </li>
                        </ul>
                    </section>
                </li>
            </ol>
        </div>
    </main>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import * as THREE from 'three'
import { withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { createTimeline } from '../timeline'
import { createGlowTexture, createSpaceStage, projectPoint, type SpaceStage } from '../three/spaceStage'
import { SPACE_COLOR, SPACE_HUE, SPACE_MOTION } from '../three/tokens'

/** 归档按时间正序排列，滚动方向即时间方向：向下读 = 向未来推进。 */
const chapters = createTimeline(posts).slice().reverse().map(item => ({
    ...item,
    months: item.months.slice().reverse().map(month => ({ ...month, posts: month.posts.slice().reverse() })),
}))
const total = chapters.reduce((sum, item) => sum + item.count, 0)
const latest = posts.find(post => !/\/$/.test(post.url))?.date ?? ''

/** 星轨按真实年份跨度铺开，2021 → 2024 的空白在几何上也是空白。 */
const TRAIL_WIDTH = 22
const TRAIL_HEIGHT = 7
const CURVE_SEGMENTS = 220
const firstYear = chapters[0]?.year ?? 0
const lastYear = chapters[chapters.length - 1]?.year ?? firstYear
const yearSpan = Math.max(1, lastYear - firstYear)
const trailY = (x: number) => Math.sin(x * .3) * 1.7 + Math.sin(x * .12 + .8) * .65
const xForYear = (year: number) => ((year - firstYear) / yearSpan - .5) * TRAIL_WIDTH
const xForChapter = (index: number) => xForYear(chapters[index]?.year ?? firstYear)
/** 章节序号可为小数，用于在两年之间插值机位。 */
const xForFocus = (value: number) => {
    const lower = Math.max(0, Math.min(chapters.length - 1, Math.floor(value)))
    const upper = Math.min(chapters.length - 1, lower + 1)
    const ratio = Math.max(0, Math.min(1, value - lower))
    return xForChapter(lower) + (xForChapter(upper) - xForChapter(lower)) * ratio
}

const activeIndex = ref(0)
const activeYear = computed<number | ''>(() => chapters[activeIndex.value]?.year ?? '')
const activeCount = computed(() => chapters[activeIndex.value]?.count ?? 0)
const progress = ref(0)
const ready = ref(false)
const unavailable = ref(false)
const canvasKey = ref(0)
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const anchors = ref<{ year: number; index: number }[]>([])
const anchorElements = new Map<number, HTMLElement>()
const sectionElements = new Map<number, HTMLElement>()
const pad = (value: number) => String(value).padStart(2, '0')

let stage: SpaceStage | null = null
let group: THREE.Group | null = null
let litStars: THREE.Points | null = null
let litTrail: THREE.Line | null = null
let halo: THREE.Sprite | null = null
let dust: THREE.Points | null = null
let starCount = 0
const nodePositions: { year: number; x: number; y: number; z: number }[] = []
/** 每颗星按时间顺序排列的横坐标，用于把“点亮进度”换算成曲线长度。 */
const starXs: number[] = []
const starEnds: number[] = []
let smoothFocus = 0
let focusWeight = 0
let focusIndex = 0
let engaged = false
let disposed = false
let scrollFrame = 0

/** 固定种子的伪随机，保证同一篇文章每次都在同一位置。 */
const noise = (seed: number) => {
    const value = Math.sin(seed * 12.9898) * 43758.5453
    return value - Math.floor(value)
}

function setAnchor(year: number, element: unknown): void {
    if (element instanceof HTMLElement) anchorElements.set(year, element)
    else anchorElements.delete(year)
}
function setSection(year: number, element: unknown): void {
    if (element instanceof HTMLElement) sectionElements.set(year, element)
    else sectionElements.delete(year)
}

/** 点击年份或星轨标签：滚动到对应章节，机位会随滚动自然推进过去。 */
function scrollToYear(year: number): void {
    const element = sectionElements.get(year)
    if (!element) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' })
}

/** 文章越多视距越远，避免密集年份的星点糊成一片。 */
function chapterZoom(index: number): number {
    const count = chapters[index]?.count ?? 1
    return Math.max(1.18, Math.min(1.72, 1.78 - Math.sqrt(count) * .048))
}

/** 阅读线（视口 52%）落在哪一章，同时给出章内进度，用于推进机位与亮度。 */
function settle(): void {
    if (!chapters.length) return
    const line = window.innerHeight * .52
    let index = 0
    let fraction = 0
    chapters.forEach((chapter, position) => {
        const element = sectionElements.get(chapter.year)
        if (!element) return
        const rect = element.getBoundingClientRect()
        if (rect.top > line) return
        index = position
        fraction = Math.max(0, Math.min(1, (line - rect.top) / Math.max(1, rect.height)))
    })
    activeIndex.value = index
    // 章节后 28% 才开始把镜头交给下一年，读当前年份时画面保持稳定。
    const handover = Math.max(0, (fraction - .72) / .28)
    focusIndex = Math.min(chapters.length - 1, index + handover)
    engaged = index > 0 || fraction > .06
    progress.value = Math.min(1, (index + fraction) / chapters.length)
    stage?.requestRender()
}

function onScroll(): void {
    if (scrollFrame) return
    scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        settle()
    })
}

function build(): void {
    if (disposed || !canvas.value || !chapters.length) return
    stage = createSpaceStage({ canvas: canvas.value, camera: { fov: 40, position: [0, 0, 13] }, maxPixelRatio: 1.6 })
    if (!stage) { unavailable.value = true; return }
    stage.setFrame({ width: TRAIL_WIDTH + 1.8, height: TRAIL_HEIGHT })
    const glow = createGlowTexture()
    group = new THREE.Group()
    stage.scene.add(group)

    // 星点：每年一簇，散布在时间曲线上；数量决定疏密，年份间距保持真实。
    const spots: { x: number; y: number; z: number }[] = []
    nodePositions.length = 0
    starEnds.length = 0
    chapters.forEach(chapter => {
        const cx = xForYear(chapter.year)
        const yearPosts = chapter.months.flatMap(month => month.posts)
        const spread = Math.min(2.7, 1.15 + Math.sqrt(yearPosts.length) * .15)
        yearPosts.forEach((_, index) => {
            const ratio = yearPosts.length > 1 ? index / (yearPosts.length - 1) : .5
            const drift = noise(index + chapter.year * 1.7)
            const tilt = noise(index * 2.3 + chapter.year)
            const x = cx + (ratio - .5) * spread + (drift - .5) * .3
            spots.push({ x, y: trailY(x) + (tilt - .5) * 1.15, z: (drift - .5) * 1.5 })
        })
        starEnds.push(spots.length)
        nodePositions.push({ year: chapter.year, x: cx, y: trailY(cx), z: .4 })
    })
    starCount = spots.length
    starXs.length = 0
    starXs.push(...spots.map(spot => spot.x))

    const positions = new Float32Array(starCount * 3)
    const colors = new Float32Array(starCount * 3)
    const color = new THREE.Color()
    spots.forEach((spot, index) => {
        positions[index * 3] = spot.x
        positions[index * 3 + 1] = spot.y
        positions[index * 3 + 2] = spot.z
        const depth = spot.x / TRAIL_WIDTH + .5
        color.setHSL((SPACE_HUE.leaf + depth * 22) / 360, .68, .6 + depth * .12)
        colors[index * 3] = color.r
        colors[index * 3 + 1] = color.g
        colors[index * 3 + 2] = color.b
    })
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const litGeometry = new THREE.BufferGeometry()
    litGeometry.setAttribute('position', geometry.getAttribute('position'))
    litGeometry.setAttribute('color', geometry.getAttribute('color'))

    group.add(new THREE.Points(geometry, new THREE.PointsMaterial({
        map: glow, size: .26, sizeAttenuation: true, transparent: true, opacity: .3,
        depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending,
    })))
    litStars = new THREE.Points(litGeometry, new THREE.PointsMaterial({
        map: glow, size: .34, sizeAttenuation: true, transparent: true, opacity: 1,
        depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending,
    }))
    group.add(litStars)

    // 时间曲线：平滑弧线，随滚动逐段点亮。
    const curve = new THREE.BufferGeometry().setFromPoints(Array.from({ length: CURVE_SEGMENTS + 1 }, (_, index) => {
        const x = (index / CURVE_SEGMENTS - .5) * TRAIL_WIDTH
        return new THREE.Vector3(x, trailY(x), 0)
    }))
    group.add(new THREE.Line(curve, new THREE.LineBasicMaterial({
        color: SPACE_COLOR.blue, transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false,
    })))
    litTrail = new THREE.Line(curve.clone(), new THREE.LineBasicMaterial({
        color: SPACE_COLOR.teal, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false,
    }))
    group.add(litTrail)

    // 年份节点：光晕 + 一个始终跟随当前年份的大光球。
    const nodeGeometry = new THREE.BufferGeometry()
    const nodeColors = new Float32Array(nodePositions.length * 3)
    nodePositions.forEach((node, index) => {
        const ratio = index / Math.max(1, nodePositions.length - 1)
        color.setHSL((SPACE_HUE.leaf + ratio * 18) / 360, .72, .74)
        nodeColors[index * 3] = color.r
        nodeColors[index * 3 + 1] = color.g
        nodeColors[index * 3 + 2] = color.b
    })
    nodeGeometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(nodePositions.flatMap(node => [node.x, node.y, node.z])), 3))
    nodeGeometry.setAttribute('color', new THREE.BufferAttribute(nodeColors, 3))
    group.add(new THREE.Points(nodeGeometry, new THREE.PointsMaterial({
        map: glow, size: .62, sizeAttenuation: true, transparent: true, opacity: .95,
        depthWrite: false, vertexColors: true, blending: THREE.AdditiveBlending,
    })))
    halo = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, color: SPACE_COLOR.teal, transparent: true, opacity: .5,
        depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    group.add(halo)

    dust = new THREE.Points(
        new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 702 }, () => (Math.random() - .5) * 26), 3)),
        new THREE.PointsMaterial({ color: 0x8fd8ff, size: .05, transparent: true, opacity: .4, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    stage.scene.add(dust)

    const world = new THREE.Vector3()
    stage.onFrame(({ delta, elapsed, reducedMotion }) => {
        if (!group) return
        const ease = (rate: number) => 1 - Math.exp(-delta * rate)
        const targetFocus = reducedMotion ? (chapters.length - 1) / 2 : focusIndex
        const targetWeight = reducedMotion || !engaged ? 0 : 1
        smoothFocus += (targetFocus - smoothFocus) * ease(5)
        focusWeight += (targetWeight - focusWeight) * ease(4)
        const focus = Math.max(0, Math.min(chapters.length - 1, smoothFocus))
        const cx = xForFocus(focus)
        const zoom = 1 + (chapterZoom(Math.round(focus)) - 1) * focusWeight
        group.scale.setScalar(zoom)
        // 未进入正文时停在全景，进入后把当前年份推到画面中心。
        group.position.x = -cx * zoom * focusWeight
        group.position.y = -trailY(cx) * zoom * focusWeight
        group.rotation.x = -.08 + Math.sin(focus * .7) * .04
        group.rotation.y = Math.sin(focus * .55) * .12

        const lower = Math.max(0, Math.min(chapters.length - 1, Math.floor(focus)))
        const upper = Math.min(chapters.length - 1, lower + 1)
        const reveal = reducedMotion
            ? starCount
            : starEnds[lower] + (starEnds[upper] - starEnds[lower]) * (focus - lower)
        const litCount = Math.max(4, Math.min(starCount, Math.round(reveal)))
        litStars?.geometry.setDrawRange(0, litCount)
        const boundary = starXs[Math.min(starXs.length - 1, litCount - 1)] ?? 0
        litTrail?.geometry.setDrawRange(0, Math.max(2, Math.round((boundary / TRAIL_WIDTH + .5) * CURVE_SEGMENTS)))
        if (halo) {
            halo.position.set(cx, trailY(cx), .6)
            const pulse = reducedMotion ? 1 : 1 + Math.sin(elapsed * 1.8) * .07
            const size = (1.9 + Math.sqrt(chapters[Math.round(focus)]?.count ?? 1) * .11) * pulse
            halo.scale.set(size, size, 1)
        }
        if (dust) dust.rotation.y = elapsed * SPACE_MOTION.dustDrift
        group.updateMatrixWorld()
        layoutAnchors(world)
    })

    anchors.value = nodePositions.map((node, index) => ({ year: node.year, index }))
    ready.value = true
    stage.requestRender()
}

/** 年份标签跟随三维节点；重叠或越界时顺次下移或隐藏。 */
function layoutAnchors(world: THREE.Vector3): void {
    if (!stage || !group) return
    const activeStage = stage
    const activeGroup = group
    const width = activeStage.width
    const height = activeStage.height
    const placed: { x: number; y: number }[] = []
    for (const anchor of anchors.value) {
        const element = anchorElements.get(anchor.year)
        const node = nodePositions[anchor.index]
        if (!element || !node) continue
        world.set(node.x, node.y, node.z).applyMatrix4(activeGroup.matrixWorld)
        const projected = projectPoint(world, activeStage.camera, width, height)
        // 全景时首尾年份贴着画布边缘，把标签收进安全区而不是直接隐藏。
        const left = Math.max(10, Math.min(width - 58, projected.x - 16))
        // 标签压在年份光晕上方，避免遮住最亮的星点。
        let top = projected.y - 21
        if (left + 48 > width - 168 && top < 124) top = 126
        while (placed.some(point => Math.abs(point.x - left) < 56 && Math.abs(point.y - top) < 18)) top += 19
        const visible = projected.onScreen
            && projected.x > -24 && projected.x < width + 24
            && top > 34 && top < height - 38
        placed.push({ x: left, y: top })
        element.style.transform = `translate3d(${left}px, ${top}px, 0)`
        element.style.opacity = visible ? String(Math.max(.45, Math.min(1, 1.1 - Math.abs(projected.depth) * .45))) : '0'
        element.style.pointerEvents = visible ? 'auto' : 'none'
        element.style.zIndex = String(Math.round(500 - projected.depth * 200))
    }
}

onMounted(async () => {
    await nextTick()
    settle()
    build()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
})

onBeforeUnmount(() => {
    disposed = true
    if (scrollFrame) cancelAnimationFrame(scrollFrame)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('resize', onScroll)
    stage?.dispose()
    stage = null
    group = null
    litStars = null
    litTrail = null
    halo = null
    dust = null
    anchorElements.clear()
    sectionElements.clear()
    ready.value = false
    canvasKey.value += 1
})
</script>

<style scoped>
.timeline-page {
    --timeline-stage-height: clamp(250px, 34vh, 360px);
    /* 移动端顶部是 48px 的本地导航条，桌面端才是完整导航高度。 */
    --timeline-rail-top: var(--vp-nav-height);
    width: 100%;
    max-width: var(--blog-page-max-width);
    margin-inline: auto;
    padding: 24px var(--blog-page-gutter) 48px;
}
.timeline-page__head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 28px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--blog-border);
}
.timeline-page__identity > p:first-child { margin: 0 0 6px; color: var(--vp-c-text-2); font: 10px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; }
.timeline-page__identity h1 { display: flex; align-items: baseline; gap: 12px; margin: 0; font-size: clamp(26px, 2.4vw, 36px); font-weight: 650; letter-spacing: -.6px; }
.timeline-page__identity h1 span { padding: 1px 8px; border: 1px solid var(--blog-border); border-radius: 4px; color: var(--vp-c-brand-1); font: 12px/1.8 var(--vp-font-family-mono); letter-spacing: 2px; }
.timeline-page__summary { margin: 8px 0 0; color: var(--vp-c-text-2); font-size: 13px; }
.timeline-page__years { display: flex; flex-wrap: wrap; gap: 5px; }
.timeline-page__years button {
    display: inline-flex;
    align-items: baseline;
    gap: 6px;
    min-height: 32px;
    padding: 4px 10px;
    border: 1px solid var(--blog-border);
    border-radius: 6px;
    background: var(--blog-panel);
    color: var(--vp-c-text-2);
    font: 12px/1.6 var(--vp-font-family-mono);
    cursor: pointer;
    transition: color .18s, border-color .18s, background .18s;
}
.timeline-page__years button small { color: var(--vp-c-text-3); font-size: 10px; font-variant-numeric: tabular-nums; }
.timeline-page__years button:hover,
.timeline-page__years button.is-active {
    border-color: color-mix(in srgb, var(--vp-c-brand-1) 55%, var(--blog-border));
    background: color-mix(in srgb, var(--vp-c-brand-1) 9%, var(--blog-panel));
    color: var(--vp-c-brand-1);
}
.timeline-page__years button.is-active small { color: var(--vp-c-brand-1); }

.timeline-story { position: relative; margin-top: 16px; }
.timeline-rail { position: sticky; top: calc(var(--timeline-rail-top) + var(--vp-layout-top-height, 0px)); z-index: 6; }
/* 下方列表从舞台底部滑出，用一层底色渐变做淡入，避免生硬截断。 */
.timeline-rail::after {
    content: '';
    position: absolute;
    top: calc(100% - 1px);
    left: 0;
    right: 0;
    height: 22px;
    background: linear-gradient(var(--vp-c-bg), transparent);
    pointer-events: none;
}
.timeline-rail__stage {
    position: relative;
    height: var(--timeline-stage-height);
    overflow: hidden;
    isolation: isolate;
    border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 24%, var(--blog-border));
    border-radius: 12px;
    background: radial-gradient(ellipse at 50% 50%, rgba(20, 54, 74, .55), transparent 68%), linear-gradient(150deg, #061019, #03080f 60%, #05101a);
    user-select: none;
    -webkit-user-select: none;
}
.timeline-rail__stage::after { content: ''; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 0 90px 24px #01040a99; }
.timeline-rail__stage canvas { display: block; width: 100%; height: 100%; pointer-events: none; opacity: 0; transition: opacity .6s ease; }
.timeline-rail__stage.is-ready canvas { opacity: 1; }
.timeline-rail__signature { position: absolute; top: 14px; left: 16px; display: flex; align-items: center; gap: 8px; margin: 0; color: #7fa4bb; font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; pointer-events: none; }
.timeline-rail__signature > span { width: 4px; height: 4px; border-radius: 50%; background: #7dcaff; box-shadow: 0 0 8px #6caeff; }
.timeline-rail__signature b { padding: 1px 4px; border: 1px solid #7182d044; border-radius: 3px; color: #a5b4fc; font-weight: 400; letter-spacing: 1px; }
.timeline-rail__years { position: absolute; inset: 0; pointer-events: none; }
.timeline-rail__years button {
    position: absolute;
    top: 0;
    left: 0;
    padding: 3px 7px;
    border: 1px solid #b2caed26;
    border-radius: 4px;
    background: #050c16cc;
    color: #cfe4f5;
    font: 10px/1.4 var(--vp-font-family-mono);
    letter-spacing: 1px;
    pointer-events: auto;
    cursor: pointer;
    backdrop-filter: blur(4px);
    opacity: 0;
}
/* 首帧投影前隐藏年份锚点，避免服务端渲染的标签重叠在左上角。 */
.timeline-rail__stage.is-ready .timeline-rail__years button { opacity: 1; }
.timeline-rail__years button:hover, .timeline-rail__years button.is-active { border-color: #58e5cb88; color: #58e5cb; background: #0c2230e6; }
.timeline-rail__years button:focus-visible { outline: 1px solid #b5d7ff; outline-offset: 2px; }
.timeline-rail__readout {
    position: absolute;
    top: 12px;
    right: 14px;
    width: 132px;
    padding: 8px 10px 10px;
    border: 1px solid #b2caed22;
    border-radius: 8px;
    background: #04090fcc;
    backdrop-filter: blur(6px);
    text-align: right;
    pointer-events: none;
}
.timeline-rail__chapter { margin: 0; color: #7f9db5; font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 1.4px; }
.timeline-rail__chapter span { margin-left: 3px; color: #4f6d84; }
.timeline-rail__year { margin: 2px 0 0; color: #d7f6ff; font: 25px/1.1 var(--vp-font-family-mono); letter-spacing: 1px; text-shadow: 0 0 18px #58e5cb66; font-variant-numeric: tabular-nums; }
.timeline-rail__count { margin: 2px 0 7px; color: #8aa7bd; font: 10px/1.5 var(--vp-font-family-mono); }
.timeline-rail__bar { display: block; height: 2px; overflow: hidden; border-radius: 2px; background: #16303f; }
.timeline-rail__bar i { display: block; height: 100%; background: linear-gradient(90deg, #6ea8ff, #58e5cb); transform-origin: left center; transition: transform .18s linear; }
.timeline-rail__hint { position: absolute; left: 16px; bottom: 12px; margin: 0; color: #7f97ac; font-size: 10px; pointer-events: none; }
.timeline-rail__fallback { position: absolute; inset: 44% 10% auto; margin: 0; text-align: center; color: #cfe0f5; font-size: 13px; }

.timeline-list { margin: 34px 0 0; padding: 0; list-style: none; }
.timeline-list__year {
    position: relative;
    padding: 0 0 32px 28px;
    border-left: 1px solid var(--blog-border);
    scroll-margin-top: calc(var(--timeline-rail-top) + var(--vp-layout-top-height, 0px) + var(--timeline-stage-height) + 30px);
}
.timeline-list__year + .timeline-list__year { margin-top: 26px; }
.timeline-list__year::before {
    content: '';
    position: absolute;
    top: 12px;
    left: -4px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--blog-border);
    transition: background .3s, box-shadow .3s;
}
.timeline-list__year.is-active::before {
    background: var(--vp-c-brand-1);
    box-shadow: 0 0 14px var(--vp-c-brand-1), 0 0 0 4px color-mix(in srgb, var(--vp-c-brand-1) 14%, transparent);
}
.timeline-list__year > header { display: flex; align-items: baseline; gap: 10px; }
.timeline-list__year h2 { margin: 0; font: 22px/1.4 var(--vp-font-family-mono); letter-spacing: 1px; transition: color .25s; }
.timeline-list__year.is-active h2 { color: var(--vp-c-brand-1); }
.timeline-list__year > header span { color: var(--vp-c-text-2); font-size: 12px; }
.timeline-list__code { margin-left: auto; color: var(--vp-c-text-3); font: 10px/1.5 var(--vp-font-family-mono); letter-spacing: 1.4px; }
.timeline-list__month { margin-top: 12px; padding: 12px 14px; border: 1px solid var(--blog-border); border-radius: 10px; background: var(--blog-panel); transition: border-color .3s; }
.timeline-list__year.is-active .timeline-list__month { border-color: color-mix(in srgb, var(--vp-c-brand-1) 22%, var(--blog-border)); }
.timeline-list__month h3 { margin: 0 0 6px; color: var(--vp-c-text-2); font: 11px/1.5 var(--vp-font-family-mono); letter-spacing: 1px; }
.timeline-list__month ul { margin: 0; padding: 0; list-style: none; }
.timeline-list__month li + li { border-top: 1px solid var(--blog-border); }
.timeline-list__month a { display: flex; align-items: baseline; justify-content: space-between; gap: 10px 18px; padding: 8px 2px; color: var(--vp-c-text-1); font-size: 14px; line-height: 1.7; }
.timeline-list__month a:hover { color: var(--vp-c-brand-1); }
.timeline-list__title { min-width: 0; }
.timeline-list__meta { display: flex; flex-shrink: 0; align-items: center; gap: 8px; color: var(--vp-c-text-2); font: 11px/1.5 var(--vp-font-family-mono); }
.timeline-list__tag { padding: 1px 6px; border: 1px solid var(--blog-border); border-radius: 4px; }
.timeline-list__meta time { font-variant-numeric: tabular-nums; }
@media (max-height: 720px) {
    .timeline-page { --timeline-stage-height: clamp(200px, 27vh, 280px); }
}
/* 960px 以下导航随页面滚走，顶部只剩 48px 的本地导航条。 */
@media (max-width: 959px) {
    .timeline-page { --timeline-rail-top: 48px; }
}
@media (max-width: 767px) {
    .timeline-page { padding-top: 18px; }
    .timeline-page__head { align-items: flex-start; }
    .timeline-rail__readout { width: 112px; padding: 6px 8px 8px; }
    .timeline-rail__year { font-size: 21px; }
    .timeline-list { margin-top: 28px; }
    .timeline-list__month a { flex-direction: column; gap: 2px; }
    .timeline-list__meta { flex-wrap: wrap; }
}
@media (prefers-reduced-motion: reduce) {
    .timeline-rail__stage canvas { transition: none; }
    .timeline-rail__bar i { transition: none; }
    .timeline-list__year::before, .timeline-list__year h2, .timeline-list__month { transition: none; }
}
</style>
