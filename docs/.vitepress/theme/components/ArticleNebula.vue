<template>
    <section class="article-nebula" :aria-label="tr('文章星云检索台')">
        <div class="article-nebula__stage">
            <canvas ref="canvas" class="article-nebula__canvas" aria-hidden="true" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerCancel" @pointerleave="onPointerLeave" />
            <div class="article-nebula__hud" aria-hidden="true">
                <span class="article-nebula__badge">NEBULA INDEX</span>
                <span v-if="focusHint" class="article-nebula__focus">{{ focusHint }}</span>
                <span v-else>{{ activeCount === posts.length ? posts.length : `${activeCount} / ${posts.length}` }} {{ isEn ? 'articles' : '篇' }} · {{ clusters.length }} {{ isEn ? 'clusters' : '簇' }} · {{ yearSpan }}</span>
            </div>
            <p v-if="hovered" class="article-nebula__tip" :class="{ 'is-flipped': hovered.flip }" :style="{ left: `${hovered.x}px`, top: `${hovered.y}px` }" aria-hidden="true">
                <strong>{{ hovered.title }}</strong><span>{{ hovered.meta }}</span>
            </p>
        </div>
        <div v-if="years.length" class="article-nebula__years" role="group" :aria-label="tr('按创建年份筛选文章')">
            <button v-for="item in years" :key="item.value" type="button" class="article-nebula__year" :class="{ 'is-empty': !item.count }" :disabled="!item.count && item.value !== year" :aria-pressed="item.value === year" :aria-label="item.count ? (isEn ? `${item.label}: ${item.count} articles` : `${item.label} 年，${item.count} 篇文章`) : item.label" :title="item.count ? `${item.label} · ${item.count} ${isEn ? 'articles' : '篇'}` : undefined" @click="toggleYear(item.value)">
                <span class="article-nebula__bar"><i :style="{ height: `${item.height}%` }" /></span><span>{{ item.label }}</span>
            </button>
        </div>
        <p v-if="isEn" class="article-nebula__summary">{{ posts.length }} articles across {{ clusters.length }} topic clusters. Hover a star to preview its title, drag stars to spin the nebula, click a star to open the article, click a halo to filter a topic, or use the year bars below to filter by year.</p>
        <p v-else class="article-nebula__summary">共 {{ posts.length }} 篇文章，分布在 {{ clusters.length }} 个专题星簇中。悬停星点预览标题，拖动星点可以拨动星云，点击星点打开文章，点击光团筛选专题，点击下方年份条按年过滤。</p>
    </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useData, withBase } from 'vitepress'
import type { BlogPost } from '../../../../src/types/blog'
import type { PostYearFilter } from '../blog'
import { postYearCounts } from '../blog'
import { searchArticles } from '../articleDiscovery'
import { articleGroups, categoryLabels, postCategory } from '../../articleTaxonomy.mjs'
import { useI18n } from '../i18n'

const { isEn, tr } = useI18n()

const props = defineProps<{
    posts: BlogPost[]
    group: string
    category: string
    query: string
    tag: string
    year: PostYearFilter
}>()
const emit = defineEmits<{ select: [group: string, category: string]; year: [value: PostYearFilter]; preview: [url: string] }>()

/** 星簇沿色相从青到紫排列，与全站深空配色同源。 */
const HUE_START = 186
const HUE_SPAN = 112
const GOLDEN = 2.3999632

interface NebulaStar {
    post: BlogPost
    url: string
    hue: number
    x: number
    y: number
    homeX: number
    homeY: number
    size: number
    phase: number
}

interface NebulaCluster {
    id: string
    label: string
    hue: number
    categories: string[]
    stars: NebulaStar[]
    cx: number
    cy: number
    radius: number
    halo: CanvasGradient | null
}

/** 稳定的伪随机数：同一篇文章在任何时候都落在同一个位置。 */
function random01(seed: string): number {
    let value = 2166136261
    for (let index = 0; index < seed.length; index++) value = Math.imul(value ^ seed.charCodeAt(index), 16777619)
    return (value >>> 0) / 4294967295
}

const catalog: NebulaCluster[] = articleGroups.map((group, index) => ({
    id: group.id,
    label: tr(group.text),
    hue: HUE_START + (HUE_SPAN * index) / Math.max(1, articleGroups.length - 1),
    categories: group.categories,
    stars: [], cx: 0, cy: 0, radius: 0, halo: null,
}))
const clusterByCategory = new Map<string, NebulaCluster>()
catalog.forEach(cluster => cluster.categories.forEach(category => clusterByCategory.set(category, cluster)))
let fallback: NebulaCluster | undefined

/** 把每篇文章放进它所属的专题星团；未知分类退回一个兜底星团，保证总数与列表一致。 */
function clusterOf(url: string): NebulaCluster {
    const category = postCategory(url)
    const known = clusterByCategory.get(category)
    if (known) return known
    fallback ??= { id: 'other', label: tr('其他'), hue: HUE_START + HUE_SPAN, categories: [], stars: [], cx: 0, cy: 0, radius: 0, halo: null }
    return fallback
}

for (const post of props.posts) {
    const cluster = clusterOf(post.url)
    cluster.stars.push({
        post,
        url: post.url,
        hue: cluster.hue,
        x: 0, y: 0, homeX: 0, homeY: 0,
        size: 1.1 + Math.min(2.3, post.tags.length * .28),
        phase: random01(`phase:${post.url}`) * Math.PI * 2,
    })
}
const clusters = [...catalog, ...(fallback ? [fallback] : [])].filter(cluster => cluster.stars.length)
const stars = clusters.flatMap(cluster => cluster.stars)

const { isDark } = useData()
const canvas = ref<HTMLCanvasElement | null>(null)

/** 当前筛选范围内的文章，年份条与列表共用同一份统计口径。 */
const scoped = computed(() => {
    const categories = props.group ? articleGroups.find(group => group.id === props.group)?.categories ?? [] : []
    const inScope = props.posts.filter(post => {
        const category = postCategory(post.url)
        if (props.category) return category === props.category
        if (!props.group) return true
        return categories.includes(category)
    })
    return searchArticles(inScope, props.query).filter(post => !props.tag || post.tags.includes(props.tag))
})
const visible = computed(() => scoped.value.filter(post => props.year === 'all' || post.createdYear === props.year))
const activeUrls = computed(() => new Set(visible.value.map(post => post.url)))
const activeCount = computed(() => visible.value.length)

/** 用全部文章确定年份刻度和柱高基准，切换分类只更新各年份的篇数。 */
const yearAxis = computed(() => postYearCounts(props.posts).flatMap(({ value, count }) =>
    typeof value === 'number' ? [{ year: value, count }] : []
))
const years = computed(() => {
    const axis = yearAxis.value
    if (!axis.length) return []
    const from = axis[axis.length - 1].year
    const to = axis[0].year
    const peak = Math.max(...axis.map(item => item.count))
    const counts = new Map(postYearCounts(scoped.value).map(({ value, count }) => [value, count]))
    return Array.from({ length: to - from + 1 }, (_, index) => {
        const value = from + index
        const count = counts.get(value) ?? 0
        return { value, count, label: String(value), height: count ? Math.max(10, Math.round(count / peak * 100)) : 0 }
    })
})
const yearSpan = computed(() => {
    const axis = yearAxis.value
    return axis.length ? `${axis[axis.length - 1].year} — ${axis[0].year}` : tr('暂无年份')
})

const hovered = ref<{ title: string; meta: string; x: number; y: number; flip: boolean; url: string } | null>(null)
const hoveredCluster = ref('')
let hoveredStar: NebulaStar | null = null
let lastPreview = ''
/** 悬停时提示可切换分类；当前筛选未命中时，不把零写成分类篇数。 */
const focusHint = computed(() => {
    const cluster = clusters.find(item => item.id === hoveredCluster.value)
    if (!cluster) return ''
    const count = activeCountIn(cluster)
    const label = count ? `${cluster.label} · ${count} ${isEn.value ? 'articles' : '篇'}` : cluster.label
    return `${label} · ${isEn.value ? 'click to filter' : '点击筛选'}`
})

let context: CanvasRenderingContext2D | null = null
let width = 0, height = 0, pixelRatio = 1
let background: HTMLCanvasElement | null = null
let frame = 0
let reduced = false
let running = true
let lastPaint = 0
let resizeObserver: ResizeObserver | undefined
let intersectionObserver: IntersectionObserver | undefined
let media: MediaQueryList | undefined
let motionHandler: ((event: MediaQueryListEvent) => void) | undefined

/** 一次点击产生的碎屑与冲击环，寿命结束即从数组里移除。 */
interface Spark { x: number; y: number; vx: number; vy: number; life: number; span: number; hue: number; radius: number }
interface Ripple { x: number; y: number; life: number; span: number; hue: number }
const sparks: Spark[] = []
const ripples: Ripple[] = []
let drag: { star: NebulaStar; offsetX: number; offsetY: number; startX: number; startY: number; moved: boolean; id: number } | null = null
let navigateTimer = 0

function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value))
}

/**
 * 星点绕固定簇心缓慢转动。悬停与拖动时留住当前星点，松手后平滑回到轨道。
 * @param delta 距上次绘制的秒数。
 * @param clock 动画时间（秒）；减少动效时为 0。
 */
function updateStars(delta: number, clock: number): void {
    const ease = reduced ? 1 : 1 - Math.exp(-delta * 9)
    clusters.forEach((cluster, index) => {
        const angle = clock * (index % 2 ? -.23 : .23)
        const sin = Math.sin(angle)
        const cos = Math.cos(angle)
        for (const star of cluster.stars) {
            if (star === drag?.star || star === hoveredStar) continue
            const x = star.homeX - cluster.cx
            const y = star.homeY - cluster.cy
            const targetX = clamp(cluster.cx + x * cos - y * sin * 1.65, 8, width - 8)
            const targetY = clamp(cluster.cy + x * sin / 1.65 + y * cos, 14, height - 10)
            star.x += (targetX - star.x) * ease
            star.y += (targetY - star.y) * ease
        }
    })
}

function updateSparks(delta: number): void {
    if (!delta) return
    for (let index = sparks.length - 1; index >= 0; index--) {
        const spark = sparks[index]
        spark.life += delta
        if (spark.life >= spark.span) { sparks.splice(index, 1); continue }
        spark.x += spark.vx * delta
        spark.y += spark.vy * delta
        spark.vx *= 1 - delta * 2.6
        spark.vy = spark.vy * (1 - delta * 2.6) + delta * 26
    }
    for (let index = ripples.length - 1; index >= 0; index--) {
        ripples[index].life += delta
        if (ripples[index].life >= ripples[index].span) ripples.splice(index, 1)
    }
}

function activeCountIn(cluster: NebulaCluster): number {
    const urls = activeUrls.value
    return cluster.stars.reduce((total, star) => total + (urls.has(star.url) ? 1 : 0), 0)
}

/** 星簇沿一条浅弧线铺开，单簇内部用黄金角螺旋保证分布均匀且可复现。 */
function layout(): void {
    if (!context) return
    const padX = Math.max(42, width * .062)
    // 窄屏里簇距变小，半径必须跟着收，否则 7 个光团会糊成一整条。
    const maxRadius = Math.min(height * .38, (width / Math.max(1, clusters.length)) * .72)
    clusters.forEach((cluster, index) => {
        const t = clusters.length === 1 ? .5 : index / (clusters.length - 1)
        cluster.cx = padX + t * (width - padX * 2)
        cluster.cy = height * .46 + Math.sin(t * Math.PI * 1.55 + .5) * height * .1
        cluster.radius = Math.min(maxRadius, 20 + Math.sqrt(cluster.stars.length) * 4.2)
        const gradient = context!.createRadialGradient(cluster.cx, cluster.cy, 0, cluster.cx, cluster.cy, cluster.radius * 1.36)
        const light = isDark.value ? 62 : 48
        gradient.addColorStop(0, `hsla(${cluster.hue}, 88%, ${light}%, ${isDark.value ? .24 : .16})`)
        gradient.addColorStop(.5, `hsla(${cluster.hue}, 88%, ${light}%, ${isDark.value ? .09 : .06})`)
        gradient.addColorStop(1, `hsla(${cluster.hue}, 80%, ${light}%, 0)`)
        cluster.halo = gradient
        cluster.stars.forEach((star, order) => {
            const angle = order * GOLDEN + random01(`angle:${star.url}`) * .8
            const spread = cluster.radius * Math.sqrt((order + .5) / cluster.stars.length) * (.86 + random01(`spread:${star.url}`) * .3)
            star.homeX = clamp(cluster.cx + Math.cos(angle) * spread * 1.24, 8, width - 8)
            star.homeY = clamp(cluster.cy + Math.sin(angle) * spread * .7, 14, height - 10)
            star.x = star.homeX
            star.y = star.homeY
        })
    })
}

/** 背景（渐变 + 星云带 + 尘埃）只随尺寸和主题重建，不参与逐帧绘制。 */
function buildBackground(): void {
    const buffer = document.createElement('canvas')
    buffer.width = Math.max(1, Math.round(width))
    buffer.height = Math.max(1, Math.round(height))
    const brush = buffer.getContext('2d')
    if (!brush) return
    const dark = isDark.value
    const base = brush.createLinearGradient(0, 0, width, height)
    base.addColorStop(0, dark ? '#071520' : '#f4fafd')
    base.addColorStop(.55, dark ? '#04101a' : '#edf6fb')
    base.addColorStop(1, dark ? '#030a11' : '#e6f0f7')
    brush.fillStyle = base
    brush.fillRect(0, 0, width, height)
    const band = brush.createRadialGradient(width * .5, height * .52, 0, width * .5, height * .52, width * .52)
    band.addColorStop(0, dark ? 'rgba(46, 92, 120, .3)' : 'rgba(122, 192, 214, .22)')
    band.addColorStop(1, 'rgba(0, 0, 0, 0)')
    brush.fillStyle = band
    brush.fillRect(0, 0, width, height)
    for (let index = 0; index < 150; index++) {
        brush.globalAlpha = .06 + random01(`dust:${index}:a`) * .16
        brush.fillStyle = dark ? '#cfe6ff' : '#5f7f95'
        brush.beginPath()
        brush.arc(random01(`dust:${index}:x`) * width, random01(`dust:${index}:y`) * height, .6 + random01(`dust:${index}:r`) * .8, 0, Math.PI * 2)
        brush.fill()
    }
    brush.globalAlpha = 1
    background = buffer
}

function paint(now: number): void {
    const paint = context
    if (!paint || !width || !height) return
    const dark = isDark.value
    const clock = reduced ? 0 : now / 1000
    const delta = lastPaint ? Math.min(.05, Math.max(0, (now - lastPaint) / 1000)) : 0
    lastPaint = now
    updateStars(delta, clock)
    updateSparks(delta)
    const urls = activeUrls.value
    const focus = hoveredCluster.value || props.group
    paint.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    paint.clearRect(0, 0, width, height)
    if (background) paint.drawImage(background, 0, 0, width, height)

    // 光团：当前命中的簇保持呼吸，其余压暗，避免 7 个光晕互相抢注意力。
    for (const cluster of clusters) {
        if (!cluster.halo) continue
        const active = !focus || focus === cluster.id
        paint.globalAlpha = (active ? 1 : .32) * (1 + Math.sin(clock * .7 + cluster.cx * .01) * .08)
        paint.fillStyle = cluster.halo
        paint.beginPath()
        paint.arc(cluster.cx, cluster.cy, cluster.radius * 1.5, 0, Math.PI * 2)
        paint.fill()
    }
    paint.globalAlpha = 1

    // 连向簇心的细线，把散点读成结构而非噪点。
    for (const cluster of clusters) {
        const active = !focus || focus === cluster.id
        paint.strokeStyle = `hsla(${cluster.hue}, 82%, ${dark ? 70 : 42}%, ${active ? .1 : .03})`
        paint.lineWidth = 1
        paint.beginPath()
        for (const star of cluster.stars) {
            paint.moveTo(cluster.cx, cluster.cy)
            paint.lineTo(star.x, star.y)
        }
        paint.stroke()
    }

    // 星点：命中筛选的保持满亮度并轻微闪烁，被筛掉的只留结构轮廓。
    for (const cluster of clusters) {
        paint.fillStyle = `hsl(${cluster.hue}, ${dark ? 90 : 62}%, ${dark ? 76 : 44}%)`
        for (const star of cluster.stars) {
            const active = urls.has(star.url)
            paint.globalAlpha = active
                ? Math.min(1, (dark ? .95 : .92) * (1 + Math.sin(clock * 1.3 + star.phase) * .14))
                : (dark ? .16 : .12)
            paint.beginPath()
            paint.arc(star.x, star.y, active ? star.size : star.size * .78, 0, Math.PI * 2)
            paint.fill()
        }
    }
    paint.globalAlpha = 1

    // 爆炸碎屑：带速度拖尾，短命、带阻尼和轻微重力，颜色沿用所属星团。
    paint.lineCap = 'round'
    for (const spark of sparks) {
        const progress = spark.life / spark.span
        const alpha = Math.max(0, 1 - progress) ** 1.5
        paint.strokeStyle = `hsla(${spark.hue}, 96%, ${dark ? 84 : 44}%, ${alpha})`
        paint.lineWidth = spark.radius * (1 - progress * .5)
        paint.beginPath()
        paint.moveTo(spark.x - spark.vx * .03, spark.y - spark.vy * .03)
        paint.lineTo(spark.x, spark.y)
        paint.stroke()
    }
    for (const ripple of ripples) {
        const progress = ripple.life / ripple.span
        paint.strokeStyle = `hsla(${ripple.hue}, 92%, ${dark ? 78 : 44}%, ${Math.max(0, 1 - progress) ** 1.2 * .65})`
        paint.lineWidth = 1.6 * (1 - progress) + .3
        paint.beginPath()
        paint.arc(ripple.x, ripple.y, 5 + progress * 58, 0, Math.PI * 2)
        paint.stroke()
        // 中心闪光只占前 45% 寿命，避免整圈亮着不放。
        if (progress < .45) {
            const flash = 1 - progress / .45
            paint.globalAlpha = flash * .7
            paint.fillStyle = `hsl(${ripple.hue}, 100%, ${dark ? 88 : 52}%)`
            paint.beginPath()
            paint.arc(ripple.x, ripple.y, 4 + flash * 9, 0, Math.PI * 2)
            paint.fill()
            paint.globalAlpha = 1
        }
    }
    paint.globalAlpha = 1

    if (hoveredStar) {
        const glow = paint.createRadialGradient(hoveredStar.x, hoveredStar.y, 0, hoveredStar.x, hoveredStar.y, 18)
        glow.addColorStop(0, dark ? 'rgba(232, 255, 250, .9)' : 'rgba(12, 74, 68, .5)')
        glow.addColorStop(.35, dark ? 'rgba(88, 229, 203, .45)' : 'rgba(15, 118, 110, .22)')
        glow.addColorStop(1, 'rgba(88, 229, 203, 0)')
        paint.fillStyle = glow
        paint.beginPath()
        paint.arc(hoveredStar.x, hoveredStar.y, 18, 0, Math.PI * 2)
        paint.fill()
        paint.fillStyle = dark ? '#eafffb' : '#0f766e'
        paint.beginPath()
        paint.arc(hoveredStar.x, hoveredStar.y, hoveredStar.size + 1.6, 0, Math.PI * 2)
        paint.fill()
    }

    // 簇名贴在光团下沿，避开顶部 HUD；带底色药丸保证在光晕上也读得清。
    paint.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace'
    paint.textAlign = 'center'
    paint.textBaseline = 'middle'
    for (const cluster of clusters) {
        const active = !focus || focus === cluster.id
        // 簇间距放不下标签时只保留当前命中的那个，其余靠悬停/点击确认。
        if (width / clusters.length < 92 && !(focus && active)) continue
        const count = activeCountIn(cluster)
        const label = clusterText(cluster)
        const text = count ? `${label} · ${count}` : label
        const bottom = Math.min(height - 10, cluster.cy + cluster.radius + 9)
        const textWidth = paint.measureText(text).width
        const centerX = clamp(cluster.cx, textWidth / 2 + 8, width - textWidth / 2 - 8)
        paint.globalAlpha = active ? 1 : .45
        paint.fillStyle = dark ? 'rgba(3, 10, 17, .72)' : 'rgba(248, 252, 253, .82)'
        paint.beginPath()
        paint.roundRect(centerX - textWidth / 2 - 7, bottom - 8, textWidth + 14, 16, 8)
        paint.fill()
        paint.fillStyle = dark ? (active ? '#d8f2ff' : '#7e97a8') : (active ? '#173440' : '#6c8796')
        paint.fillText(text, centerX, bottom + .5)
    }
    paint.globalAlpha = 1
}

/** 星云标签空间有限，英文用短名，避免相邻星簇的标签互相重叠。 */
const EN_CLUSTER_LABEL: Record<string, string> = {
    languages: 'Languages',
    engineering: 'Frameworks',
    ai: 'AI',
    backend: 'Backend',
    graphics: 'Graphics',
    source: 'Algorithms',
    indie: 'Indie',
    other: 'Other',
}

function clusterText(cluster: NebulaCluster): string {
    return isEn.value ? EN_CLUSTER_LABEL[cluster.id] ?? cluster.label : cluster.label
}

function requestPaint(): void {
    if (!frame && running && !document.hidden) frame = requestAnimationFrame(tick)
}

function tick(now: number): void {
    frame = 0
    paint(now)
    if (!reduced) requestPaint()
}

function resize(): void {
    const element = canvas.value
    if (!element) return
    const rect = element.getBoundingClientRect()
    // 面板在窄屏被收起时不再占用动画帧。
    if (rect.width < 40 || rect.height < 40) {
        running = false
        if (frame) cancelAnimationFrame(frame)
        frame = 0
        return
    }
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    pixelRatio = Math.min(2, window.devicePixelRatio || 1)
    element.width = Math.round(width * pixelRatio)
    element.height = Math.round(height * pixelRatio)
    context = element.getContext('2d')
    if (!context) return
    buildBackground()
    layout()
    paint(performance.now())
    running = true
    requestPaint()
}

function pointer(event: PointerEvent): { x: number; y: number } | null {
    const element = canvas.value
    if (!element) return null
    const rect = element.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function pickStar(x: number, y: number): NebulaStar | null {
    let best: NebulaStar | null = null
    let bestDistance = 13 * 13
    for (const star of stars) {
        const distance = (star.x - x) ** 2 + (star.y - y) ** 2
        if (distance < bestDistance) { bestDistance = distance; best = star }
    }
    return best
}

function pickCluster(x: number, y: number): NebulaCluster | null {
    for (const cluster of clusters) {
        // 光团中心足够密集，星点优先；空档与下方的簇名药丸都作为筛选热区。
        if ((cluster.cx - x) ** 2 + (cluster.cy - y) ** 2 < (cluster.radius * .72) ** 2) return cluster
        const labelY = Math.min(height - 10, cluster.cy + cluster.radius + 9)
        if (Math.abs(y - labelY) < 11 && Math.abs(x - cluster.cx) < 64) return cluster
    }
    return null
}

function preview(url: string): void {
    if (url === lastPreview) return
    lastPreview = url
    emit('preview', url)
}

function onPointerDown(event: PointerEvent): void {
    const point = pointer(event)
    if (!point) return
    const star = pickStar(point.x, point.y)
    if (!star) return
    drag = {
        star,
        offsetX: star.x - point.x,
        offsetY: star.y - point.y,
        startX: point.x,
        startY: point.y,
        moved: false,
        id: event.pointerId,
    }
    const element = canvas.value
    if (element) {
        // 合成事件或指针已释放时浏览器会抛 NotFoundError，捕获后仍按普通拖拽处理。
        try { element.setPointerCapture(event.pointerId) } catch { /* 忽略 */ }
        element.style.cursor = 'grabbing'
    }
    hovered.value = null
    hoveredStar = null
    hoveredCluster.value = ''
    preview('')
}

function onPointerMove(event: PointerEvent): void {
    const point = pointer(event)
    if (!point) return
    if (drag) {
        const { star } = drag
        if (Math.hypot(point.x - drag.startX, point.y - drag.startY) > 4) drag.moved = true
        star.x = clamp(point.x + drag.offsetX, 6, width - 6)
        star.y = clamp(point.y + drag.offsetY, 6, height - 6)
        // 拖拽期间没有持续动画时（减少动效），也要把位移画出来。
        if (reduced) paint(performance.now())
        return
    }
    const star = pickStar(point.x, point.y)
    hoveredStar = star
    hoveredCluster.value = star ? '' : pickCluster(point.x, point.y)?.id ?? ''
    const element = canvas.value
    if (element) element.style.cursor = star ? 'grab' : hoveredCluster.value ? 'pointer' : 'default'
    preview(star?.post.url ?? '')
    if (!star) { hovered.value = null; return }
    const category = tr(categoryLabels[postCategory(star.post.url)] || '未分类')
    hovered.value = {
        url: star.post.url,
        title: star.post.title.replace(/^\d+[、.．]\s*/, ''),
        meta: `${category} · ${star.post.createdYear ?? tr('未注明年份')} · ${star.post.tags.length} ${isEn.value ? 'tags' : '个标签'}`,
        x: star.x,
        y: star.y,
        flip: star.x > width - 240,
    }
}

function onPointerLeave(): void {
    if (drag) return
    hoveredStar = null
    hovered.value = null
    hoveredCluster.value = ''
    preview('')
}

/**
 * 松手：拖动的星点回到轨道，未拖动的点击触发光效后打开文章。
 * @param event 松手的指针事件。
 */
function onPointerUp(event: PointerEvent): void {
    const element = canvas.value
    if (!drag) {
        const point = pointer(event)
        if (!point) return
        const cluster = pickCluster(point.x, point.y)
        if (cluster && cluster.id !== 'other') emit('select', cluster.id, '')
        return
    }
    const { star, moved } = drag
    drag = null
    if (element) {
        if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId)
        element.style.cursor = 'default'
    }
    if (moved) {
        requestPaint()
        return
    }
    ignite(star)
    requestPaint()
    // 先让爆炸播到有观感再跳转；减少动效模式下直接打开。
    window.clearTimeout(navigateTimer)
    navigateTimer = window.setTimeout(() => window.location.assign(withBase(star.post.url)), reduced ? 0 : 300)
}

function onPointerCancel(): void {
    if (!drag) return
    drag = null
    const element = canvas.value
    if (element) element.style.cursor = 'default'
    requestPaint()
}

/** 点击时先炸开：中心闪光 + 冲击波 + 一簇拖尾火花，给跳转留出可看见的反馈。 */
function ignite(star: NebulaStar): void {
    if (reduced) return
    ripples.push({ x: star.x, y: star.y, life: 0, span: .58, hue: star.hue })
    for (let index = 0; index < 34; index++) {
        const angle = Math.random() * Math.PI * 2
        const speed = 60 + Math.random() * 210
        sparks.push({
            x: star.x,
            y: star.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            span: .4 + Math.random() * .38,
            hue: star.hue,
            radius: 1.2 + Math.random() * 1.9,
        })
    }
    // 几颗速度慢、寿命长的余烬，让爆炸不是一瞬间就干净消失。
    for (let index = 0; index < 6; index++) {
        const angle = Math.random() * Math.PI * 2
        const speed = 18 + Math.random() * 42
        sparks.push({
            x: star.x,
            y: star.y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            span: .9 + Math.random() * .5,
            hue: star.hue,
            radius: 1 + Math.random() * .8,
        })
    }
}

/** 再次点击已选年份即回到全部年份，避免额外一个重置按钮。 */
function toggleYear(value: number): void {
    emit('year', props.year === value ? 'all' : value)
}

onMounted(() => {
    media = window.matchMedia('(prefers-reduced-motion: reduce)')
    reduced = media.matches
    motionHandler = (event: MediaQueryListEvent) => {
        reduced = event.matches
        if (reduced) { if (frame) cancelAnimationFrame(frame); frame = 0; paint(performance.now()) }
        else requestPaint()
    }
    media.addEventListener('change', motionHandler)
    if (typeof ResizeObserver !== 'undefined' && canvas.value) {
        resizeObserver = new ResizeObserver(() => resize())
        resizeObserver.observe(canvas.value)
    }
    if (typeof IntersectionObserver !== 'undefined' && canvas.value) {
        intersectionObserver = new IntersectionObserver(entries => {
            running = entries.some(entry => entry.isIntersecting)
            if (running) requestPaint()
        })
        intersectionObserver.observe(canvas.value)
    }
    document.addEventListener('visibilitychange', requestPaint)
    resize()
})

onBeforeUnmount(() => {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    window.clearTimeout(navigateTimer)
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    if (motionHandler) media?.removeEventListener('change', motionHandler)
    document.removeEventListener('visibilitychange', requestPaint)
    background = null
    context = null
})

// 主题或筛选变化时重建光晕并立即重绘；减少动效模式下没有持续动画，必须主动刷新。
watch(isDark, () => { buildBackground(); layout(); paint(performance.now()) })
watch([() => props.group, () => props.category, () => props.query, () => props.tag, () => props.year], () => {
    hovered.value = null
    hoveredStar = null
    if (reduced) paint(performance.now())
})
</script>

<style scoped>
.article-nebula {
    position: relative;
    flex-shrink: 0;
    margin: 0 var(--blog-page-gutter) 12px;
    border: 1px solid var(--blog-border);
    border-radius: var(--blog-radius);
    background: var(--blog-panel);
    overflow: hidden;

    & .article-nebula__stage {
        position: relative;
        height: 148px;
    }
    & .article-nebula__canvas {
        display: block;
        width: 100%;
        height: 100%;
        /* 桌面端独占手势，拖动星点不会选中文字或触发页面滚动；窄屏保留纵向滚动。 */
        touch-action: none;
        user-select: none;
    }

    & .article-nebula__hud {
        position: absolute;
        left: 12px;
        top: 10px;
        display: flex;
        align-items: center;
        gap: 8px;
        max-width: calc(100% - 24px);
        color: var(--blog-muted);
        font: 10px/1.5 var(--vp-font-family-mono);
        letter-spacing: .4px;
        pointer-events: none;
    }
    & .article-nebula__badge {
        padding: 2px 7px;
        border: 1px solid var(--blog-border);
        border-radius: 999px;
        color: var(--vp-c-brand-1);
        background: var(--blog-panel);
        letter-spacing: 1.4px;
    }
    & .article-nebula__focus {
        color: var(--vp-c-brand-1);
        letter-spacing: .2px;
    }

    & .article-nebula__tip {
        position: absolute;
        z-index: 2;
        display: grid;
        gap: 2px;
        max-width: 224px;
        margin: 0;
        padding: 7px 10px;
        border: 1px solid var(--blog-border);
        border-radius: 8px;
        background: var(--blog-panel);
        box-shadow: var(--blog-hover-shadow);
        pointer-events: none;
        transform: translate(14px, -50%);

        &.is-flipped { transform: translate(calc(-100% - 14px), -50%); }
        & strong { color: var(--vp-c-text-1); font-size: 12px; font-weight: 600; line-height: 1.5; }
        & span { color: var(--blog-muted); font: 10px/1.5 var(--vp-font-family-mono); }
    }

    & .article-nebula__years {
        display: flex;
        align-items: flex-end;
        gap: 5px;
        height: 54px;
        padding: 5px 12px 6px;
    }
    /* 年份柱共用一条基线，读起来才像一轴时间，而不是漂浮的方块。 */
    & .article-nebula__bar {
        display: flex;
        align-items: flex-end;
        flex: 1;
        min-height: 0;
        border-bottom: 1px solid var(--blog-border);
    }
    & .article-nebula__year {
        display: flex;
        flex: 1;
        flex-direction: column;
        align-items: stretch;
        justify-content: flex-end;
        gap: 2px;
        height: 100%;
        padding: 0;
        border: 0;
        background: none;
        color: var(--blog-muted);
        cursor: pointer;

        & i {
            display: block;
            width: 100%;
            max-width: 46px;
            margin-inline: auto;
            min-height: 2px;
            border-radius: 2px 2px 0 0;
            background: rgba(110, 168, 255, .8);
            transition: background 160ms ease;
        }
        & span { font: 9px/1.2 var(--vp-font-family-mono); text-align: center; }
        &:hover:not(:disabled) i { background: rgba(88, 229, 203, .9); }
        &:hover:not(:disabled) span { color: var(--vp-c-text-1); }
        &[aria-pressed='true'] i { background: var(--vp-c-brand-1); }
        &[aria-pressed='true'] span { color: var(--vp-c-brand-1); }
        &.is-empty { cursor: default; & i { background: var(--blog-border); } & span { opacity: .5; } }
        &:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; border-radius: 4px; }
    }

    & .article-nebula__summary {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    @media (min-width: 900px) and (min-height: 640px) {
        & .article-nebula__stage { height: 136px; }
    }
    @media (min-width: 900px) and (min-height: 800px) {
        & .article-nebula__stage { height: clamp(150px, 19vh, 190px); }
    }
    @media (max-width: 899px) {
        & .article-nebula__stage { height: 132px; }
        & .article-nebula__hud span:last-child { display: none; }
        & .article-nebula__canvas { touch-action: pan-y; }
    }
}
@media (prefers-reduced-motion: reduce) {
    .article-nebula .article-nebula__year i { transition: none; }
}
</style>
