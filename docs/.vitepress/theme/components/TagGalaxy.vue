<template>
    <section class="tag-galaxy" :aria-label="tr('标签星系')">
        <div ref="surface" class="tag-galaxy__stage" :class="{ 'is-ready': ready }" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="endDrag" @pointercancel="endDrag" @click="pickNode" @keydown="onKeydown">
            <canvas :key="canvasKey" ref="canvas" aria-hidden="true" />
            <div class="tag-galaxy__targets">
                <button v-for="tag in nodes" :key="tag.name" type="button" :ref="element => setTarget(tag.name, element)" class="tag-galaxy__target" :class="{ 'is-active': highlighted === tag.name }" :style="{ '--tag-color': tag.css }" :aria-pressed="active === tag.name" :aria-label="isEn ? `${tag.name}, ${tag.count} articles` : `${tag.name}，${tag.count} 篇文章`" @pointerenter="setHover(tag.name)" @pointerleave="setHover('')" @focus="setHover(tag.name)" @blur="setHover('')" @click.stop="emit('select', tag.name)">
                    <span class="tag-galaxy__label"><span class="tag-galaxy__dot" aria-hidden="true" />{{ tag.name }}<small>{{ tag.count }}</small></span>
                </button>
            </div>
            <p class="tag-galaxy__signature" aria-hidden="true"><span />TAG GALAXY <b>3D</b></p>
            <p v-if="active" class="tag-galaxy__spot" aria-live="polite">{{ active }} · {{ tr('共现') }} <b>{{ neighborNames.length }}</b> {{ isEn ? 'tags' : '个标签' }}</p>
            <p v-if="unavailable" class="tag-galaxy__fallback" role="status">{{ tr('当前浏览器无法绘制三维星系，请使用下方的标签索引。') }}</p>
            <div class="tag-galaxy__controls" @pointerdown.stop @click.stop @dblclick.stop>
                <button type="button" :aria-label="tr('缩小星系')" :disabled="zoom <= .7" @click="changeZoom(1 / 1.2)">−</button>
                <span>{{ Math.round(zoom * 100) }}%</span>
                <button type="button" :aria-label="tr('放大星系')" :disabled="zoom >= 1.8" @click="changeZoom(1.2)">＋</button>
                <span class="tag-galaxy__separator" />
                <button type="button" :title="tr('重置视角')" :aria-label="tr('重置视角')" @click="reset">⤢</button>
                <button type="button" :aria-pressed="autoRotate" :title="autoRotate ? tr('暂停旋转') : tr('自动旋转')" :aria-label="autoRotate ? tr('暂停旋转') : tr('自动旋转')" @click="toggleAutoRotate">{{ autoRotate ? 'Ⅱ' : '▷' }}</button>
            </div>
            <p class="tag-galaxy__hint">{{ tr('拖拽旋转 · 方向键微调 · 点击星点点亮共现关系 · 星点越大文章越多') }}</p>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import * as THREE from 'three'
import { createGlowTexture, createSpaceStage, projectPoint, type SpaceStage } from '../three/spaceStage'
import { tagGroups } from '../tags'
import { useI18n } from '../i18n'

const { isEn, tr } = useI18n()

interface GalaxyEntry { name: string; count: number }
interface GalaxyNode extends GalaxyEntry { css: string; color: number; base: number }
interface GalaxyLink { a: string; b: string; weight: number }

const props = defineProps<{ entries: GalaxyEntry[]; active: string; focused?: string; visible: string[]; links: GalaxyLink[] }>()
const emit = defineEmits<{ select: [name: string]; hover: [name: string] }>()

const groupStyles: Record<string, { css: string; color: number }> = {
    frontend: { css: '#58e5cb', color: 0x58e5cb },
    ai: { css: '#8b9cff', color: 0x8b9cff },
    backend: { css: '#6fb7ff', color: 0x6fb7ff },
    engineering: { css: '#7ee0b8', color: 0x7ee0b8 },
    foundations: { css: '#c9a7ff', color: 0xc9a7ff },
    practice: { css: '#9fe1ff', color: 0x9fe1ff },
    other: { css: '#9ab0c8', color: 0x9ab0c8 },
}
const tagGroup = new Map<string, string>(tagGroups.flatMap(group => group.tags.map(tag => [tag, group.id] as [string, string])))

const nodes = computed<GalaxyNode[]>(() => props.entries.map((entry, index) => {
    const group = groupStyles[tagGroup.get(entry.name) ?? 'other'] ?? groupStyles.other
    return { ...entry, css: group.css, color: group.color, base: .24 + Math.sqrt(entry.count) * .105 + (index % 3) * .01 }
}))
const visibleSet = computed(() => new Set(props.visible))
/** 选中标签的共现邻居集合，用来把无关星点压暗成背景；没有邻居时不压暗。 */
const neighborSet = computed(() => {
    if (!props.active) return null
    const names = new Set<string>()
    for (const link of props.links) {
        if (link.a === props.active) names.add(link.b)
        else if (link.b === props.active) names.add(link.a)
    }
    if (!names.size) return null
    names.add(props.active)
    return names
})
const neighborNames = computed(() => [...(neighborSet.value ?? [])].filter(name => name !== props.active))
const surface = useTemplateRef<HTMLElement>('surface')
const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const hovered = ref('')
/** 星系自身悬停、下方索引悬停和已选中标签统一成一个高亮目标。 */
const highlighted = computed(() => hovered.value || props.focused || props.active)
const autoRotate = ref(true)
const zoom = ref(1)
const ready = ref(false)
const unavailable = ref(false)
const canvasKey = ref(0)
const targets = new Map<string, HTMLElement>()

let stage: SpaceStage | null = null
let group: THREE.Group | null = null
let galaxy: { name: string; position: THREE.Vector3; sprite: THREE.Sprite }[] = []
let nodeMap = new Map<string, GalaxyNode>()
let places = new Map<string, THREE.Vector3>()
let coLinks: THREE.LineSegments | null = null
let spotLines: THREE.LineSegments | null = null
let yaw = -.4
let pitch = .18
let drag: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null = null
let suppressClick = false
let disposed = false

/** 斐波那契球面分布保证大标签与小标签均匀铺开，避免聚成一团。 */
function spherePosition(index: number, total: number, radius: number): THREE.Vector3 {
    const shifted = (index * 37) % Math.max(total, 1)
    const y = 1 - (shifted / Math.max(total - 1, 1)) * 2
    const ring = Math.sqrt(Math.max(0, 1 - y * y))
    const theta = shifted * 2.399963
    return new THREE.Vector3(Math.cos(theta) * ring * radius, y * radius * .82, Math.sin(theta) * ring * radius)
}

function setTarget(name: string, element: unknown): void {
    if (element instanceof HTMLElement) targets.set(name, element)
    else targets.delete(name)
}

/** 同时更新星系内高亮并通知下方索引，形成上下联动。 */
function setHover(name: string): void {
    hovered.value = name
    emit('hover', name)
    stage?.requestRender()
}

function applyCamera(): void {
    stage?.setZoom(zoom.value)
}
function changeZoom(factor: number): void {
    zoom.value = Math.max(.7, Math.min(1.8, zoom.value * factor))
    applyCamera()
    stage?.requestRender()
}
function reset(): void {
    autoRotate.value = false
    yaw = -.4
    pitch = .18
    zoom.value = 1
    applyCamera()
    stage?.requestRender()
}
function toggleAutoRotate(): void {
    autoRotate.value = !autoRotate.value
    if (autoRotate.value) stage?.setPaused(false)
    else stage?.requestRender()
}
function startDrag(event: PointerEvent): void {
    if (event.button !== 0 || drag) return
    suppressClick = false
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false }
}
function moveDrag(event: PointerEvent): void {
    if (!drag || drag.id !== event.pointerId) return
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5) return
    if (!drag.moved) { drag.moved = true; surface.value?.setPointerCapture(event.pointerId) }
    event.preventDefault()
    graphDelta(event.clientX - drag.x, event.clientY - drag.y)
    drag.x = event.clientX
    drag.y = event.clientY
}
function endDrag(event: PointerEvent): void {
    if (drag?.id !== event.pointerId) return
    suppressClick = drag.moved
    drag = null
    if (surface.value?.hasPointerCapture(event.pointerId)) surface.value.releasePointerCapture(event.pointerId)
}
function graphDelta(dx: number, dy: number): void {
    autoRotate.value = false
    yaw += dx * .006
    pitch = Math.max(-1.1, Math.min(1.1, pitch + dy * .005))
    stage?.requestRender()
}
function onKeydown(event: KeyboardEvent): void {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, -.1], ArrowDown: [0, .1] }
    const step = steps[event.key]
    if (!step) return
    event.preventDefault()
    graphDelta(...step)
}
/** 画布点击按屏幕距离取最近星点，命中半径小于 22px 才算选择。 */
function pickNode(event: MouseEvent): void {
    if (suppressClick && event.detail !== 0) { suppressClick = false; return }
    if (!stage || !group) return
    let nearest = ''
    let distance = 22
    const point = new THREE.Vector3()
    for (const item of galaxy) {
        item.sprite.getWorldPosition(point)
        const projected = projectPoint(point, stage.camera, stage.width, stage.height)
        if (!projected.onScreen) continue
        const current = Math.hypot(projected.x - event.offsetX, projected.y - event.offsetY)
        if (current < distance) { distance = current; nearest = item.name }
    }
    if (nearest) { emit('select', nearest); return }
    // 点击空白处：取消选中并恢复自动旋转，避免拖动或选中后一直停住。
    if (props.active) emit('select', '')
    autoRotate.value = true
    stage?.setPaused(false)
    stage?.requestRender()
}

/** 共现网按同现次数分档上色：一次同现只留一层极淡的星尘连线。 */
function createLinks(links: GalaxyLink[], opacity: number): THREE.LineSegments | null {
    const points: number[] = []
    const colors: number[] = []
    const color = new THREE.Color()
    for (const link of links) {
        const from = places.get(link.a)
        const to = places.get(link.b)
        if (!from || !to) continue
        points.push(from.x, from.y, from.z, to.x, to.y, to.z)
        color.setHSL(.55, .46, .2 + .34 * Math.min(1, Math.sqrt(link.weight) / 3))
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
    }
    if (!points.length) return null
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    return new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }))
}

/** 选中标签时重建聚光线：越常一起出现，线越接近青白。 */
function refreshSpot(): void {
    if (spotLines) {
        group?.remove(spotLines)
        spotLines.geometry.dispose()
        spotLines.material.dispose()
        spotLines = null
    }
    if (!group || !props.active) return
    const related = props.links.filter(link => link.a === props.active || link.b === props.active)
    if (!related.length) return
    const max = Math.max(...related.map(link => link.weight))
    const points: number[] = []
    const colors: number[] = []
    const color = new THREE.Color()
    for (const link of related) {
        const from = places.get(link.a)
        const to = places.get(link.b)
        if (!from || !to) continue
        points.push(from.x, from.y, from.z, to.x, to.y, to.z)
        color.setHSL(.47, .7, .46 + .3 * (link.weight / max))
        colors.push(color.r, color.g, color.b, color.r, color.g, color.b)
    }
    if (!points.length) return
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    spotLines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }))
    group.add(spotLines)
}

function build(): void {
    if (disposed || !canvas.value) return
    stage = createSpaceStage({ canvas: canvas.value, camera: { fov: 44, position: [0, 0, 11] }, maxPixelRatio: 1.6 })
    if (!stage) { unavailable.value = true; return }
    // 声明星系包围盒：舞台按宽高共同取景，窄面板不裁切、宽面板不留大片空白。
    stage.setFrame({ width: 10.4, height: 8.4, padding: 1.06 })
    applyCamera()
    group = new THREE.Group()
    stage.scene.add(group)
    const glow = createGlowTexture()
    const sphereRadius = 4.6
    nodeMap = new Map(nodes.value.map(node => [node.name, node]))
    galaxy = nodes.value.map((node, index) => {
        const position = spherePosition(index, nodes.value.length, sphereRadius)
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glow,
            color: node.color,
            transparent: true,
            opacity: .92,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }))
        sprite.position.copy(position)
        sprite.scale.setScalar(node.base)
        group!.add(sprite)
        return { name: node.name, position, sprite }
    })
    // 一层极淡的尘埃，让球壳内部不至于空荡。
    const dust = new THREE.Points(
        new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: 900 }, () => (Math.random() - .5) * 14), 3)),
        new THREE.PointsMaterial({ color: 0x8fd8ff, size: .035, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending }),
    )
    stage.scene.add(dust)

    // 共现网作为底图常驻，聚光线只在选中标签时叠加。
    places = new Map(galaxy.map(item => [item.name, item.position]))
    coLinks = createLinks(props.links, .1)
    if (coLinks) group.add(coLinks)
    refreshSpot()

    group.rotation.set(pitch, yaw, 0)
    const world = new THREE.Vector3()
    stage.onFrame(({ elapsed, delta, reducedMotion }) => {
        if (!group) return
        // 面板越宽横向铺得越开，避免星系在大屏上缩成一小团。
        const stretch = Math.min(2.1, Math.max(1, stage!.aspect / 2.2))
        group.scale.x += (stretch - group.scale.x) * .12
        if (!reducedMotion && autoRotate.value && !drag && !props.active && !highlighted.value) yaw += delta * .12
        group.rotation.y += (yaw - group.rotation.y) * .18
        group.rotation.x += (pitch - group.rotation.x) * .18
        dust.rotation.y = elapsed * .01
        const boxes: { x: number; y: number; w: number; h: number }[] = []
        // 搜索结果很少时给命中的星点加一圈脉冲，否则在暗网里很难一眼找到。
        const pingable = visibleSet.value.size < props.entries.length && visibleSet.value.size <= 12
        for (const item of galaxy) {
            const element = targets.get(item.name)
            if (!element) continue
            item.sprite.getWorldPosition(world)
            const projected = projectPoint(world, stage!.camera, stage!.width, stage!.height)
            const focused = highlighted.value === item.name
            const matched = visibleSet.value.has(item.name)
            // 选中标签后，与它没有共现关系的星点退成背景；仅悬停时轻度压暗其余星点。
            const dim = neighborSet.value && !neighborSet.value.has(item.name) ? .14 : (highlighted.value && !focused ? .55 : 1)
            const depth = Math.max(0, Math.min(1, 1 - (projected.depth + 1) / 2))
            // 取整到整像素，避免亚像素位移导致标签文字发虚。
            element.style.transform = `translate3d(${Math.round(projected.x) - 6}px, ${Math.round(projected.y) - 6}px, 0)`
            element.style.zIndex = String(Math.round(1000 - projected.depth * 500))
            element.style.opacity = String((focused ? 1 : (matched ? .35 + depth * .65 : .08)) * dim)
            element.classList.toggle('is-match', pingable && matched)
            const glow = item.sprite.material as THREE.SpriteMaterial
            const target = (focused ? 1 : matched ? 1 : .28) * dim
            glow.opacity = reducedMotion ? target : glow.opacity + (target - glow.opacity) * .16
            const label = element.firstElementChild as HTMLElement | null
            if (!label) continue
            const node = nodeMap.get(item.name)
            const width = Math.max(56, [...item.name].reduce((sum, char) => sum + (/[^\x00-\xff]/.test(char) ? 12 : 7.2), 20))
            const height = 29
            const box = { x: projected.x + 8, y: projected.y - height / 2, w: width, h: height }
            const crowded = boxes.some(other => box.x < other.x + other.w + 6 && box.x + box.w + 6 > other.x && box.y < other.y + other.h + 4 && box.y + box.h + 4 > other.y)
            const show = dim === 1 && (focused || (matched && !crowded && !!node && node.count >= 5 && projected.x > 4 && projected.x < stage!.width - width - 10 && projected.y > 26 && projected.y < stage!.height - 40))
            label.style.visibility = show ? 'visible' : 'hidden'
            if (show) boxes.push(box)
        }
    })
    ready.value = true
    stage.requestRender()
}

function teardown(): void {
    stage?.dispose()
    stage = null
    group = null
    galaxy = []
    nodeMap.clear()
    places.clear()
    coLinks = null
    spotLines = null
    targets.clear()
    ready.value = false
    canvasKey.value += 1
}

watch([() => props.active, visibleSet], () => {
    refreshSpot()
    // 搜索收窄结果时，整张共现网退到背景，让匹配星点成为唯一焦点。
    if (coLinks) (coLinks.material as THREE.LineBasicMaterial).opacity = visibleSet.value.size === props.entries.length ? .1 : .035
    stage?.requestRender()
})

/** 下方索引悬停时立即重绘一帧，减少动效模式下也能看到高亮变化。 */
watch(() => props.focused, () => stage?.requestRender())

onMounted(() => {
    build()
})

onBeforeUnmount(() => {
    disposed = true
    teardown()
})
</script>

<style scoped>
.tag-galaxy { margin-top: 16px; }
.tag-galaxy__stage {
    position: relative;
    height: clamp(320px, 44vh, 460px);
    overflow: hidden;
    isolation: isolate;
    border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 26%, var(--blog-border));
    border-radius: 12px;
    background:
        radial-gradient(ellipse at 50% 46%, color-mix(in srgb, var(--vp-c-brand-1) 12%, transparent), transparent 62%),
        linear-gradient(160deg, #071019, #03080f 62%, #050b14);
    color: #d8e7f4;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
    cursor: grab;
}
.tag-galaxy__stage:active { cursor: grabbing; }
.tag-galaxy__stage:focus-visible { outline: 2px solid #6ce8d7; outline-offset: 2px; }
.tag-galaxy__stage::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    box-shadow: inset 0 0 90px 24px #01040a99;
}
.tag-galaxy__stage canvas { display: block; width: 100%; height: 100%; pointer-events: none; opacity: 0; transition: opacity .6s ease; }
.tag-galaxy__stage.is-ready canvas { opacity: 1; }
.tag-galaxy__targets { position: absolute; inset: 0; pointer-events: none; }
.tag-galaxy__target {
    position: absolute;
    top: 0;
    left: 0;
    width: 12px;
    height: 12px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: transparent;
    pointer-events: auto;
    cursor: pointer;
    opacity: 0;
}
/* 首帧投影前保持隐藏，避免服务端渲染的标签堆在左上角。 */
.tag-galaxy__stage.is-ready .tag-galaxy__target { opacity: .8; }
.tag-galaxy__target:focus-visible { outline: 1px solid #b5d7ff; outline-offset: 4px; }
.tag-galaxy__label {
    position: absolute;
    top: 50%;
    left: 12px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 5px 9px;
    transform: translateY(-50%);
    border: 1px solid color-mix(in srgb, var(--tag-color) 32%, transparent);
    border-radius: 8px;
    background: #050d16f2;
    color: #eef8ff;
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
    white-space: nowrap;
    pointer-events: none;
    -webkit-font-smoothing: antialiased;
}
.tag-galaxy__label small { color: var(--tag-color); font: 9px/1.4 var(--vp-font-family-mono); }
.tag-galaxy__dot { width: 5px; height: 5px; border-radius: 50%; background: var(--tag-color); box-shadow: 0 0 7px var(--tag-color); }
.tag-galaxy__target.is-active { z-index: 2200 !important; opacity: 1 !important; }
.tag-galaxy__target.is-active .tag-galaxy__label { visibility: visible !important; border-color: var(--tag-color); background: #0a1a24f2; }
.tag-galaxy__target.is-match::after { content: ''; position: absolute; inset: -9px; border: 1px solid var(--tag-color); border-radius: 50%; animation: tag-ping 1.8s ease-out infinite; pointer-events: none; }
@keyframes tag-ping {
    0% { transform: scale(.55); opacity: .95; }
    70% { transform: scale(1.3); opacity: 0; }
    100% { transform: scale(1.3); opacity: 0; }
}
.tag-galaxy__signature { position: absolute; top: 16px; left: 18px; display: flex; align-items: center; gap: 8px; margin: 0; color: #7fa4bb; font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; pointer-events: none; }
.tag-galaxy__signature > span { width: 4px; height: 4px; border-radius: 50%; background: #7dcaff; box-shadow: 0 0 8px #6caeff; }
.tag-galaxy__signature b { padding: 1px 4px; border: 1px solid #7182d044; border-radius: 3px; color: #a5b4fc; font-weight: 400; letter-spacing: 1px; }
.tag-galaxy__spot { position: absolute; top: 16px; right: 18px; margin: 0; padding: 3px 9px; border: 1px solid #58e5cb55; border-radius: 4px; background: #041018cc; color: #cfeef0; font: 10px/1.5 var(--vp-font-family-mono); pointer-events: none; backdrop-filter: blur(4px); }
.tag-galaxy__spot b { color: #58e5cb; font-weight: 500; }
.tag-galaxy__controls { position: absolute; right: 16px; bottom: 14px; display: flex; align-items: center; gap: 2px; padding: 3px; border: 1px solid #b2caed26; border-radius: 7px; background: #060d18c4; backdrop-filter: blur(10px); }
.tag-galaxy__controls button { width: 30px; height: 30px; border-radius: 4px; color: #bfe6ef; font-size: 15px; cursor: pointer; }
.tag-galaxy__controls button:hover, .tag-galaxy__controls button[aria-pressed='true'] { background: #143038; }
.tag-galaxy__controls button:disabled { opacity: .3; cursor: default; }
.tag-galaxy__controls > span:not(.tag-galaxy__separator) { min-width: 38px; text-align: center; color: #8fa8bd; font: 10px var(--vp-font-family-mono); }
.tag-galaxy__separator { width: 1px; height: 15px; margin: 0 3px; background: #b2caed26; }
.tag-galaxy__hint { position: absolute; left: 18px; bottom: 15px; max-width: calc(100% - 220px); margin: 0; color: #7f97ac; font-size: 10px; line-height: 1.5; pointer-events: none; }
.tag-galaxy__fallback { position: absolute; inset: 42% 10% auto; margin: 0; text-align: center; color: #cfe0f5; font-size: 13px; }
@media (max-width: 767px) {
    .tag-galaxy__stage { height: clamp(300px, 52vh, 420px); }
    .tag-galaxy__hint { max-width: calc(100% - 40px); bottom: 52px; }
    .tag-galaxy__controls { bottom: 10px; right: 10px; }
}
@media (prefers-reduced-motion: reduce) {
    .tag-galaxy__stage canvas { transition: none; }
    .tag-galaxy__target.is-match::after { animation: none; opacity: .8; }
}
</style>
