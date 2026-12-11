<template>
    <div ref="surface" class="neural-network" role="group" tabindex="0" aria-label="三维神经元知识网络，拖动或方向键旋转，Shift 加拖动平移，滚轮缩放" @keydown.self="onKeydown" @dragstart.prevent @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="cancelDrag" @lostpointercapture="cancelDrag" @click.capture="guardClick" @wheel.prevent="onWheel" @dblclick.self="reset">
        <canvas ref="canvas" aria-hidden="true" />
        <div class="neural-network__signature" aria-hidden="true"><span />DEEP SPACE <b>3D</b></div>
        <div class="neural-network__targets">
            <component :is="node.kind === 'article' ? 'a' : node.kind === 'category' ? 'button' : 'span'" v-for="node in scene.nodes" :key="node.id" :ref="element => setTarget(node.id, element)" class="neural-network__target" :draggable="false" :class="[node.kind, { 'is-active': hovered === node.id }]" :href="node.url ? withBase(node.url) : undefined" :type="node.kind === 'category' ? 'button' : undefined" :aria-label="node.kind === 'category' ? `${node.label}，${node.count} 篇文章，点击筛选` : node.kind === 'root' ? '知识中枢' : node.label" :title="node.label" @pointerenter="setHover(node.id)" @pointerleave="setHover('')" @focus="setHover(node.id)" @blur="setHover('')" @click="node.kind === 'category' && emit('category', node.category!)">
                <span v-if="node.kind !== 'article' || showLabels || hovered === node.id || scene.nodes.length <= 22" class="neural-network__label" :class="{ 'is-root': node.kind === 'root' }">{{ node.kind === 'root' ? '前端技术积累' : shortLabel(node.label) }}<small v-if="node.kind === 'root'">KNOWLEDGE · CONNECTED</small><small v-else-if="node.kind === 'category'">{{ node.count }} 篇</small></span>
            </component>
        </div>
        <div v-if="unavailable" class="neural-network__fallback" role="status">当前浏览器无法绘制三维网络，请通过右上角「文章列表」浏览。</div>
        <div class="neural-network__orbit" role="group" aria-label="手动旋转控制" @pointerdown.stop="suppressClick = false" @click.stop @dblclick.stop>
            <span class="neural-network__orbit-title">{{ autoRotate ? 'AUTO ORBIT' : '手动旋转' }}</span>
            <div class="neural-network__orbit-pad"><button type="button" aria-label="向左旋转" title="向左旋转" @click="rotate(-.25, 0)">←</button><button type="button" aria-label="向上旋转" title="向上旋转" @click="rotate(0, -.2)">↑</button><button type="button" aria-label="向下旋转" title="向下旋转" @click="rotate(0, .2)">↓</button><button type="button" aria-label="向右旋转" title="向右旋转" @click="rotate(.25, 0)">→</button></div>
            <button class="neural-network__auto" type="button" :aria-pressed="autoRotate" @click="toggleAutoRotate"><span aria-hidden="true" />自动旋转</button>
        </div>
        <div class="neural-network__axis" aria-hidden="true"><svg viewBox="0 0 54 54"><path d="M25 29 46 36M25 29 8 40M25 29 25 6" /><circle cx="25" cy="29" r="2" /></svg><span>X / Y / Z</span></div>
    </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { withBase } from 'vitepress'
import type { ArticleGraph } from '../../../../src/types/articleGraph'
import { createDeepSpaceField, createNeuralScene, projectNeuron, projectSpaceStar, spaceNoise, SPACE_MOTION } from '../neuralGraph'
import type { NeuralFiber, NeuralNode, Vector3 } from '../neuralGraph'

const props = defineProps<{ graph: ArticleGraph; zoom: number; hovered: string; motionPaused: boolean; showLabels: boolean }>()
const emit = defineEmits<{ 'update:hovered': [value: string]; 'update:zoom': [value: number]; category: [value: string] }>()
const scene = computed(() => createNeuralScene(props.graph))
const activeNode = computed(() => scene.value.nodes.find(node => node.id === props.hovered))
const surface = ref<HTMLDivElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
const unavailable = ref(false)
const autoRotate = ref(false)
const targets = new Map<string, HTMLElement>()
let context: CanvasRenderingContext2D | null = null
let width = 0, height = 0, pixelRatio = 1
let yaw = -.28, pitch = .14, panX = 0, panY = 0, time = 0
let frame = 0, lastFrame = 0, visible = true, reducedMotion = false
let resizeObserver: ResizeObserver | undefined
let intersectionObserver: IntersectionObserver | undefined
let media: MediaQueryList | undefined
let drag: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean; pan: boolean } | null = null
let suppressClick = false
const glows = new Map<number, HTMLCanvasElement>()
const stars = createDeepSpaceField()
const twinkles = stars.filter(star => star.layer === 2)
const twinkleStyles = twinkles.map(star => `hsla(${star.hue}, 35%, 85%, ${star.alpha})`)
const labelWidths = new Map<string, number>()
let starLayer: HTMLCanvasElement | null = null
let haloImage: HTMLCanvasElement | null = null
let nebula: HTMLCanvasElement | null = null

/** 投影结果按相机状态缓存：只有旋转、缩放、拖拽或尺寸变化时才重新计算。 */
interface ProjectedPoint { x: number; y: number; z: number; depth: number }
interface FiberDraw { fiber: NeuralFiber; points: ProjectedPoint[]; z: number; style: string; haloStyle: string; offshootStyle: string; lineWidth: number; haloWidth: number; selected: boolean; glow: HTMLCanvasElement }
interface NodeDraw { node: NeuralNode; x: number; y: number; z: number; radius: number; size: number; alpha: number; glow: HTMLCanvasElement }
let fiberDraws: FiberDraw[] = []
let nodeDraws: NodeDraw[] = []
let labelDraws: NodeDraw[] = []
let cameraScale = 1, cameraSpread = 1
let geometryDirty = true
let domDirty = true
let lastPaint = 0, lastDomSync = 0

/** Build the soft dust cloud once per resize, never at animation-frame frequency. */
function createNebula(): void {
    nebula = document.createElement('canvas')
    nebula.width = Math.min(720, Math.max(1, Math.round(width)))
    nebula.height = Math.max(1, Math.round(nebula.width * height / Math.max(1, width)))
    const ctx = nebula.getContext('2d')
    if (!ctx) { nebula = null; return }
    const w = nebula.width, h = nebula.height
    const grids = [8, 16, 32, 64].map(size => ({ size, values: Float32Array.from({ length: (size + 1) ** 2 }, (_, i) => spaceNoise(`cloud:${size}:${i}`)) }))
    const noise = (u: number, v: number): number => {
        let sum = 0
        grids.forEach(({ size, values }, octave) => {
            const x = u * size, y = v * size, ix = Math.min(size - 1, Math.floor(x)), iy = Math.min(size - 1, Math.floor(y))
            const smooth = (t: number) => t * t * (3 - 2 * t)
            const fx = smooth(x - ix), fy = smooth(y - iy), offset = iy * (size + 1) + ix
            const a = values[offset] * (1 - fx) + values[offset + 1] * fx
            const b = values[offset + size + 1] * (1 - fx) + values[offset + size + 2] * fx
            sum += (a * (1 - fy) + b * fy) * [.55, .25, .13, .07][octave]
        })
        return sum
    }
    const image = ctx.createImageData(w, h)
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const u = x / w, v = y / h, cloud = noise(u, v)
            const distance = (v - .8 + u * .62 + (cloud - .5) * .35) / .17
            const band = Math.exp(-distance * distance)
            const density = Math.max(0, cloud - .27) * band
            const index = (y * w + x) * 4
            image.data[index] = 52 + cloud * 32
            image.data[index + 1] = 64 + cloud * 38
            image.data[index + 2] = 112 + cloud * 46
            image.data[index + 3] = Math.min(110, density * 215)
        }
    }
    ctx.putImageData(image, 0, 0)
    // Tiny unresolved stars in the distant dust band, deliberately dimmer than articles.
    for (let i = 0; i < 1100; i++) {
        const t = spaceNoise(`dust:${i}:path`)
        const x = w * t, y = h * (.79 - t * .59 + (spaceNoise(`dust:${i}:offset`) - .5) * .24)
        ctx.fillStyle = `rgba(170, 186, 220, ${.02 + spaceNoise(`dust:${i}:light`) * .08})`
        ctx.fillRect(x, y, .6, .6)
    }
}

/** 暗星一次性烘焙进离屏图层，逐帧只做一次贴图；最亮的一层保留闪烁。 */
function createStarLayer(): void {
    starLayer = document.createElement('canvas')
    starLayer.width = Math.max(1, Math.round(width * pixelRatio))
    starLayer.height = Math.max(1, Math.round(height * pixelRatio))
    const ctx = starLayer.getContext('2d')
    if (!ctx) { starLayer = null; return }
    ctx.scale(pixelRatio, pixelRatio)
    for (const star of stars) {
        if (star.layer === 2) continue
        ctx.fillStyle = `hsla(${star.hue}, 35%, 85%, ${star.alpha})`
        ctx.beginPath(); ctx.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2); ctx.fill()
    }
}

/** 知识中枢的柔光预渲染成贴图，避免每帧创建径向渐变。 */
function createHalo(): void {
    const size = 256
    haloImage = document.createElement('canvas')
    haloImage.width = haloImage.height = size
    const ctx = haloImage.getContext('2d')
    if (!ctx) { haloImage = null; return }
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(210, 237, 255, .4)')
    gradient.addColorStop(.12, 'rgba(133, 201, 255, .18)')
    gradient.addColorStop(.45, 'rgba(70, 128, 218, .045)')
    gradient.addColorStop(1, 'rgba(55, 99, 180, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
}

function drawDeepSpace(ctx: CanvasRenderingContext2D): void {
    const offsetX = Math.sin(yaw) * 7, offsetY = Math.sin(pitch) * 5
    if (nebula) ctx.drawImage(nebula, -width * .025 + offsetX, -height * .025 + offsetY, width * 1.05, height * 1.05)
    if (starLayer) {
        const driftX = Math.sin(yaw) * 12, driftY = Math.sin(pitch) * 10
        ctx.drawImage(starLayer, driftX - width * .02, driftY - height * .02, width * 1.04, height * 1.04)
    }
    // 只有最亮的一层星逐帧重绘，保留细碎的闪烁。
    for (let index = 0; index < twinkles.length; index++) {
        const star = twinkles[index]
        const point = projectSpaceStar(star, width, height, yaw, pitch)
        const flicker = reducedMotion ? 1 : .88 + Math.sin(time * .4 + star.phase) * .12
        ctx.globalAlpha = star.alpha * flicker * .6
        ctx.drawImage(glow(star.hue), point.x - 7, point.y - 7, 14, 14)
        ctx.globalAlpha = flicker
        ctx.fillStyle = twinkleStyles[index]
        ctx.beginPath(); ctx.arc(point.x, point.y, star.radius, 0, Math.PI * 2); ctx.fill()
        if (star.radius > 1.33) {
            ctx.globalAlpha = star.alpha * flicker * .3
            ctx.strokeStyle = 'rgba(195, 218, 255, 1)'; ctx.lineWidth = .5
            ctx.beginPath(); ctx.moveTo(point.x - 4, point.y); ctx.lineTo(point.x + 4, point.y)
            ctx.moveTo(point.x, point.y - 4); ctx.lineTo(point.x, point.y + 4); ctx.stroke()
        }
    }
    ctx.globalAlpha = 1
}

function setTarget(id: string, element: unknown): void {
    if (element instanceof HTMLElement) targets.set(id, element)
    else targets.delete(id)
}
function shortLabel(label: string): string { return label.length > 23 ? `${label.slice(0, 23)}…` : label }
function setHover(id: string): void { if (!drag?.moved) emit('update:hovered', id) }
function related(node: NeuralNode): boolean {
    const active = activeNode.value
    return !active || active.kind === 'root' || node.kind === 'root' || node.id === active.id || node.category === active.category
}
function glow(hue: number): HTMLCanvasElement {
    const key = Math.round(hue / 10) * 10
    if (glows.has(key)) return glows.get(key)!
    const image = document.createElement('canvas')
    image.width = image.height = 96
    const ctx = image.getContext('2d')!
    const gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
    gradient.addColorStop(0, `hsla(${key}, 80%, 88%, .8)`)
    gradient.addColorStop(.07, `hsla(${key}, 80%, 68%, .44)`)
    gradient.addColorStop(.28, `hsla(${key}, 75%, 55%, .09)`)
    gradient.addColorStop(1, `hsla(${key}, 75%, 50%, 0)`)
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 96, 96)
    glows.set(key, image)
    return image
}
function requestDraw(): void {
    if (!frame && context && visible && !document.hidden) frame = requestAnimationFrame(draw)
}
function invalidate(): void {
    geometryDirty = true
    domDirty = true
}
function projectPoint(point: Vector3): ProjectedPoint {
    const projected = projectNeuron(point, yaw, pitch, cameraScale)
    return { x: projected.x * cameraSpread + width / 2 + panX, y: projected.y + height * .47 + panY, z: projected.z, depth: projected.depth }
}
function labelWidth(text: string): number {
    let cached = labelWidths.get(text)
    if (cached === undefined) {
        cached = Math.max(55, [...text].reduce((sum, char) => sum + (/[^\x00-\xff]/.test(char) ? 11 : 6.5), 18))
        labelWidths.set(text, cached)
    }
    return cached
}
/**
 * 相机静止时复用投影结果，避免每帧重复计算 7000 多个点。
 * 只有旋转、缩放、拖拽、尺寸或悬停变化才重建。
 */
function rebuildGeometry(): void {
    cameraScale = Math.min(width / 960, height / 770) * props.zoom
    // 宽屏在纵向被画布高度卡住，横向却空出一半；只放大 x 轴把星系铺开，避免纵向越界遮挡底部控制条。
    cameraSpread = Math.min(1.5, Math.max(1, width / height / 1.55))
    const fibers: FiberDraw[] = []
    for (const fiber of scene.value.fibers) {
        const points = fiber.points.map(projectPoint)
        const depth = Math.max(.25, Math.min(1, (points[9].z + 410) / 740))
        const selected = related(fiber.target)
        const highlighted = !!activeNode.value && selected
        const alpha = (fiber.trunk ? .12 : .025) + depth * (highlighted ? .4 : .15)
        fibers.push({
            fiber, points, z: points[9].z, selected,
            style: `hsla(${fiber.target.hue}, 90%, 66%, ${alpha})`,
            haloStyle: `hsla(${fiber.target.hue}, 75%, 65%, .025)`,
            offshootStyle: `hsla(${fiber.target.hue}, 90%, 70%, ${alpha * .5})`,
            lineWidth: (fiber.trunk ? .9 : .5) * Math.min(props.zoom, 1.6),
            haloWidth: fiber.trunk ? 7 : 4,
            glow: glow(fiber.target.hue),
        })
    }
    fibers.sort((a, b) => a.z - b.z)
    fiberDraws = fibers

    const nodes: NodeDraw[] = []
    for (const node of scene.value.nodes) {
        const point = projectPoint(node.position)
        const isRoot = node.kind === 'root', isCategory = node.kind === 'category'
        const radius = (isRoot ? 9 : isCategory ? 4.4 : 1.5) * point.depth * Math.sqrt(props.zoom)
        nodes.push({
            node, x: point.x, y: point.y, z: point.z, radius,
            size: radius * (isRoot ? 18 : isCategory ? 14 : 8),
            alpha: related(node) ? Math.max(isCategory ? .9 : .2, Math.min(1, (point.depth - .5) * (isRoot ? 2 : 1.3))) : .07,
            glow: glow(node.hue),
        })
    }
    nodes.sort((a, b) => a.z - b.z)
    nodeDraws = nodes
    // Reserve the hovered label first; normal labels cannot cover it.
    labelDraws = [...nodes].sort((a, b) => Number(b.node.id === props.hovered) - Number(a.node.id === props.hovered) || Number(b.node.kind === 'root') - Number(a.node.kind === 'root') || Number(a.node.kind === 'article') - Number(b.node.kind === 'article') || b.z - a.z)
    domDirty = true
}
/** 命中区与标签是绝对定位 DOM，按 30fps 同步即可，跟随手感由画布承担。 */
function syncDom(timestamp: number): void {
    if (timestamp - lastDomSync < 32) return
    lastDomSync = timestamp
    const boxes: { x: number; y: number; w: number; h: number }[] = []
    for (const item of labelDraws) {
        const { node, x, y, z } = item
        const element = targets.get(node.id)
        if (!element) continue
        element.style.transform = `translate3d(${x - 12}px, ${y - 12}px, 0)`
        element.style.zIndex = String(Math.round(z + 700))
        element.style.opacity = related(node) ? '1' : '.12'
        const label = element.firstElementChild as HTMLElement | null
        if (!label) continue
        const text = node.kind === 'root' ? '前端技术积累' : shortLabel(node.label)
        const w = labelWidth(text)
        const h = node.kind === 'article' ? 26 : 42
        const box = { x: x - w / 2, y: y + 15, w, h }
        const collision = boxes.some(b => box.x < b.x + b.w + 8 && box.x + box.w + 8 > b.x && box.y < b.y + b.h + 5 && box.y + box.h + 5 > b.y)
        const show = node.id === props.hovered || (!collision && related(node) && box.x > 8 && box.x + w < width - 8 && box.y + h < height - 94)
        label.style.visibility = show ? 'visible' : 'hidden'
        if (show) boxes.push(box)
    }
    domDirty = false
}
function trace(ctx: CanvasRenderingContext2D, points: ProjectedPoint[]): void {
    ctx.beginPath()
    for (let index = 0; index < points.length; index++) {
        const point = points[index]
        if (index) ctx.lineTo(point.x, point.y)
        else ctx.moveTo(point.x, point.y)
    }
}
/**
 * 按深度绘制网络，分类节点保留可辨识的亮芯，避免与背景星点混淆。
 * @param timestamp 浏览器动画帧时间，用于更新旋转与连线流光。
 */
function draw(timestamp: number): void {
    frame = 0
    if (!context || !width || !height) return
    const idle = !drag && !autoRotate.value && !props.hovered
    // 纯脉冲动画时降到 30fps；拖拽、悬停与自动旋转保持满帧。
    if (idle && timestamp - lastPaint < 30) { frame = requestAnimationFrame(draw); return }
    lastPaint = timestamp
    const ctx = context
    const delta = lastFrame ? Math.min(timestamp - lastFrame, 50) : 0
    lastFrame = timestamp
    const animated = !props.motionPaused && !reducedMotion
    if (animated) {
        time += delta / 1000
        if (autoRotate.value && !drag && !props.hovered) { yaw += delta * SPACE_MOTION.autoRotate; geometryDirty = true }
    }
    if (geometryDirty) { rebuildGeometry(); geometryDirty = false }
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    drawDeepSpace(ctx)
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.globalCompositeOperation = 'lighter'
    for (const item of fiberDraws) {
        const { fiber, points, selected } = item
        ctx.globalAlpha = selected ? 1 : .08
        trace(ctx, points)
        ctx.strokeStyle = item.style
        ctx.lineWidth = item.lineWidth
        ctx.stroke()
        if (fiber.trunk || props.hovered === fiber.target.id) {
            ctx.strokeStyle = item.haloStyle
            ctx.lineWidth = item.haloWidth; ctx.stroke()
        }
        // Tiny offshoots visually distinguish dendrites from ordinary graph lines.
        if (!fiber.trunk) {
            const p = points[12], next = points[14]
            ctx.beginPath(); ctx.moveTo(p.x, p.y)
            ctx.quadraticCurveTo(p.x + (next.y - p.y) * .5, p.y - (next.x - p.x) * .5, p.x + (next.y - p.y) * .8 + (next.x - p.x) * .3, p.y - (next.x - p.x) * .8 + (next.y - p.y) * .3)
            ctx.lineWidth = .45; ctx.strokeStyle = item.offshootStyle; ctx.stroke()
        }
        if (!reducedMotion && (animated || props.motionPaused)) {
            const progress = ((time * (fiber.trunk ? .18 : .12) + fiber.phase) % 1) * (points.length - 1)
            const index = Math.floor(progress), a = points[index], b = points[Math.min(index + 1, points.length - 1)]
            const x = a.x + (b.x - a.x) * (progress - index), y = a.y + (b.y - a.y) * (progress - index)
            const size = fiber.trunk ? 12 : 6
            ctx.globalAlpha = selected ? (fiber.trunk ? .7 : .25) : .025
            ctx.drawImage(item.glow, x - size / 2, y - size / 2, size, size)
        }
    }
    for (const item of nodeDraws) {
        const { node, x, y, radius } = item
        const focused = props.hovered === node.id
        const isRoot = node.kind === 'root', isCategory = node.kind === 'category'
        const hue = node.hue
        ctx.globalAlpha = item.alpha
        ctx.drawImage(item.glow, x - item.size / 2, y - item.size / 2, item.size, item.size)
        if (isRoot) {
            // One luminous nucleus anchors the composition; the rest stays in deep space.
            if (haloImage) ctx.drawImage(haloImage, x - radius * 7, y - radius * 7, radius * 14, radius * 14)
            ctx.save(); ctx.translate(x, y); ctx.rotate(-.32 + Math.sin(yaw) * .15)
            for (const ring of [3.5, 5.4]) {
                ctx.beginPath(); ctx.ellipse(0, 0, radius * ring, radius * ring * (.28 + Math.abs(Math.sin(pitch)) * .2), 0, 0, Math.PI * 2)
                ctx.strokeStyle = 'rgba(157, 202, 255, .18)'; ctx.lineWidth = .7; ctx.stroke()
            }
            ctx.restore()
        } else if (isCategory) {
            ctx.beginPath(); ctx.arc(x, y, radius * 1.8, 0, Math.PI * 2)
            ctx.strokeStyle = `hsla(${hue}, 60%, 82%, .5)`; ctx.lineWidth = .8; ctx.stroke()
        }
        ctx.beginPath(); ctx.arc(x, y, Math.max(isCategory ? 2 : .65, radius * (isCategory ? .65 : .48)), 0, Math.PI * 2)
        ctx.fillStyle = isCategory || isRoot || focused ? '#e5f7ff' : `hsl(${hue}, 100%, 78%)`; ctx.fill()
        if (focused) {
            ctx.beginPath(); ctx.arc(x, y, radius + 8, 0, Math.PI * 2)
            ctx.strokeStyle = `hsla(${hue}, 100%, 80%, .8)`; ctx.lineWidth = .8; ctx.stroke()
        }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
    if (domDirty) syncDom(timestamp)
    if (animated && visible && !document.hidden) frame = requestAnimationFrame(draw)
    // 暂停动画时若刚好被帧率节流挡下，补一帧把标签位置落到最新。
    else if (domDirty && visible && !document.hidden) requestDraw()
}
function startDrag(event: PointerEvent): void {
    if (event.button !== 0 || drag) return
    suppressClick = false
    autoRotate.value = false
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false, pan: event.shiftKey }
}
function moveDrag(event: PointerEvent): void {
    if (!drag || drag.id !== event.pointerId) return
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return
    if (!drag.moved) { drag.moved = true; surface.value?.setPointerCapture(event.pointerId); emit('update:hovered', '') }
    event.preventDefault()
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y
    if (drag.pan) { panX += dx; panY += dy }
    else { yaw += dx * .006; pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * .005)) }
    drag.x = event.clientX; drag.y = event.clientY
    invalidate()
    requestDraw()
}
function endDrag(event: PointerEvent): void {
    if (drag?.id !== event.pointerId) return
    suppressClick = drag.moved
    drag = null
    if (surface.value?.hasPointerCapture(event.pointerId)) surface.value.releasePointerCapture(event.pointerId)
    requestDraw()
}
function cancelDrag(event: PointerEvent): void { if (drag?.id === event.pointerId) { suppressClick = drag.moved; drag = null; requestDraw() } }
function guardClick(event: MouseEvent): void {
    if (suppressClick && event.detail !== 0) { event.preventDefault(); event.stopPropagation(); suppressClick = false }
}
function onWheel(event: WheelEvent): void { emit('update:zoom', Math.max(.5, Math.min(4, props.zoom * (event.deltaY > 0 ? 1 / 1.1 : 1.1)))) }
function rotate(horizontal: number, vertical: number): void {
    autoRotate.value = false
    yaw += horizontal; pitch = Math.max(-1.2, Math.min(1.2, pitch + vertical))
    invalidate()
    requestDraw()
}
function onKeydown(event: KeyboardEvent): void {
    const directions: Record<string, [number, number]> = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15] }
    const direction = directions[event.key]
    if (!direction) return
    event.preventDefault(); rotate(...direction)
}
function toggleAutoRotate(): void {
    autoRotate.value = !autoRotate.value
    if (autoRotate.value) emit('update:hovered', '')
    requestDraw()
}
function reset(): void { autoRotate.value = false; yaw = -.28; pitch = .14; panX = panY = 0; emit('update:zoom', 1); invalidate(); requestDraw() }
defineExpose({ reset })
function resize(): void {
    if (!canvas.value || !surface.value) return
    width = surface.value.clientWidth; height = surface.value.clientHeight
    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.value.width = Math.round(width * pixelRatio); canvas.value.height = Math.round(height * pixelRatio)
    createNebula()
    createStarLayer()
    invalidate()
    requestDraw()
}
function motionChanged(): void { reducedMotion = media?.matches ?? false; lastFrame = 0; requestDraw() }
function visibilityChanged(): void {
    if (document.hidden) { cancelAnimationFrame(frame); frame = 0 }
    else { lastFrame = 0; requestDraw() }
}
watch(() => [props.zoom, props.hovered, props.motionPaused, props.showLabels], () => { invalidate(); void nextTick(requestDraw) })
watch(scene, () => { reset(); void nextTick(requestDraw) })
onMounted(() => {
    context = canvas.value?.getContext('2d') ?? null
    if (!context) { unavailable.value = true; return }
    media = window.matchMedia('(prefers-reduced-motion: reduce)'); reducedMotion = media.matches
    media.addEventListener('change', motionChanged)
    createHalo()
    resizeObserver = new ResizeObserver(resize); resizeObserver.observe(surface.value!)
    intersectionObserver = new IntersectionObserver(entries => {
        visible = entries[0].isIntersecting
        if (visible) { lastFrame = 0; requestDraw() }
        else { cancelAnimationFrame(frame); frame = 0 }
    })
    intersectionObserver.observe(surface.value!)
    document.addEventListener('visibilitychange', visibilityChanged)
    window.addEventListener('pointerup', endDrag)
    window.addEventListener('pointercancel', cancelDrag)
    resize()
})
onBeforeUnmount(() => {
    cancelAnimationFrame(frame); resizeObserver?.disconnect(); intersectionObserver?.disconnect()
    media?.removeEventListener('change', motionChanged)
    document.removeEventListener('visibilitychange', visibilityChanged)
    window.removeEventListener('pointerup', endDrag)
    window.removeEventListener('pointercancel', cancelDrag)
    nebula = null; starLayer = null; haloImage = null; glows.clear(); targets.clear(); labelWidths.clear(); fiberDraws = []; nodeDraws = []; labelDraws = []
})
</script>

<style scoped>
.neural-network { position: absolute; inset: 0; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; cursor: grab; }
.neural-network:focus-visible { outline: 1px solid #4be0c6; outline-offset: -4px; }
.neural-network__orbit { position: absolute; z-index: 2100; right: 22px; top: 58px; display: flex; flex-direction: column; gap: 7px; padding: 10px; border: 1px solid #b2caed20; border-radius: 8px; background: #080e1bc4; backdrop-filter: blur(12px); cursor: default; }
.neural-network__orbit-title { color: #93b8be; font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 1px; }
.neural-network__orbit-pad { display: flex; gap: 3px; }
.neural-network__orbit-pad button { width: 28px; height: 28px; border: 1px solid #b2caed20; border-radius: 4px; color: #b4e9ec; font-size: 15px; cursor: pointer; }
.neural-network__orbit button:hover { background: #16404a; }
.neural-network__orbit button:focus-visible { outline: 2px solid #6ce8d7; outline-offset: 2px; }
.neural-network__auto { display: flex; align-items: center; justify-content: center; gap: 6px; min-height: 26px; border-radius: 4px; color: #91aeb5; font-size: 10px; cursor: pointer; }
.neural-network__auto > span { width: 5px; height: 5px; border-radius: 50%; background: #5b7881; }
.neural-network__auto[aria-pressed='true'] { color: #6ce8d7; background: #16332f; }
.neural-network__auto[aria-pressed='true'] > span { background: #6ce8d7; box-shadow: 0 0 6px #6ce8d7; }
.neural-network:active { cursor: grabbing; }
.neural-network canvas { display: block; width: 100%; height: 100%; pointer-events: none; }
.neural-network__signature { position: absolute; top: 57px; left: 22px; display: flex; align-items: center; gap: 8px; color: #6c7fa7; font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; pointer-events: none; }
.neural-network__signature > span { width: 4px; height: 4px; border-radius: 50%; background: #7dcaff; box-shadow: 0 0 8px #6caeff; }
.neural-network__signature b { margin-left: 2px; padding: 1px 4px; border: 1px solid #7182d033; border-radius: 3px; font-weight: 400; color: #a5b4fc; letter-spacing: 1px; }
.neural-network__targets { position: absolute; inset: 0; pointer-events: none; }
.neural-network__target { position: absolute; top: 0; left: 0; display: block; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 50%; pointer-events: auto; background: transparent; cursor: pointer; text-decoration: none; }
.neural-network__target.root { pointer-events: none; }
.neural-network__target:focus-visible { outline: 1px solid #b5d7ff; outline-offset: 3px; }
.neural-network__label { position: absolute; top: 28px; left: 50%; width: max-content; max-width: 240px; transform: translateX(-50%); padding: 3px 7px; border: 1px solid transparent; border-radius: 4px; color: #fff; background: #05091466; font: 11px/1.5 var(--vp-font-family-base); text-align: center; white-space: nowrap; pointer-events: none; backdrop-filter: blur(5px); }
.neural-network__label small { display: block; margin-top: 1px; color: #fff; font: 9px/1.4 var(--vp-font-family-mono); }
.neural-network__label.is-root { top: 46px; border: 0; background: transparent; font-size: 14px; color: #fff; letter-spacing: 2px; text-shadow: 0 0 18px #8abaff99; }
.neural-network__label.is-root small { margin-top: 5px; font-size: 7px; letter-spacing: 2px; color: #fff; }
.neural-network__target.is-active { z-index: 2000 !important; opacity: 1 !important; }
.neural-network__target.is-active .neural-network__label, .neural-network__target:focus-visible .neural-network__label { visibility: visible !important; color: #fff; border-color: #6ce8d766; background: #10272dee; }
.neural-network__axis { position: absolute; top: 72px; left: 22px; width: 50px; opacity: .5; pointer-events: none; }
.neural-network__axis svg { width: 46px; fill: #aabaff; stroke: #758bc8; stroke-width: 1; }
.neural-network__axis span { display: block; text-align: center; color: #8090b9; font: 7px var(--vp-font-family-mono); letter-spacing: 1px; }
.neural-network__fallback { position: absolute; inset: 45% 20px auto; color: #ced9f4; text-align: center; font-size: 13px; }
@media (max-width: 767px) { .neural-network__signature { top: 49px; left: 14px; font-size: 8px; } .neural-network__axis { top: 72px; left: 12px; width: 36px; } .neural-network__axis svg { width: 34px; } .neural-network__label { font-size: 10px; } .neural-network__orbit { top: 49px; right: 14px; padding: 7px; gap: 5px; } .neural-network__orbit-pad button { width: 26px; height: 28px; } }
@media (forced-colors: active) { .neural-network__label { color: CanvasText; background: Canvas; border-color: CanvasText; } }
</style>
