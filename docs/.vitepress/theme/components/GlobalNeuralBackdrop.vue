<template>
    <div class="neural-backdrop" :class="{ 'is-ready': ready }" aria-hidden="true">
        <canvas :key="canvasKey" ref="canvas" class="neural-backdrop__canvas" />
    </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, ref } from 'vue'
import type { NeuralField } from '../three/neuralField'
import type { SpaceStage } from '../three/spaceStage'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const ready = ref(false)
const canvasKey = ref(0)
let stage: SpaceStage | null = null
let field: NeuralField | null = null
let disposed = false
let media: MediaQueryList | undefined
const pointerTarget = { x: 0, y: 0 }
const pointerCurrent = { x: 0, y: 0 }

/** 窄屏不初始化 WebGL，保留样式渐变，避免手机端额外耗电。 */
function shouldRender(): boolean {
    return window.matchMedia('(min-width: 900px)').matches
}

/** 按视口宽度分三档节点数：越宽越密，但都比首屏场景克制。 */
function nodeBudget(width: number): number {
    if (width < 1200) return 64
    if (width < 1680) return 88
    return 112
}

function trackPointer(event: PointerEvent): void {
    pointerTarget.x = (event.clientX / window.innerWidth - .5) * 2
    pointerTarget.y = (event.clientY / window.innerHeight - .5) * 2
}

async function build(): Promise<void> {
    if (disposed || !shouldRender() || !canvas.value) return
    const [{ createSpaceStage }, { createNeuralField }] = await Promise.all([
        import('../three/spaceStage'),
        import('../three/neuralField'),
    ])
    if (disposed || stage || !canvas.value) return
    stage = createSpaceStage({
        canvas: canvas.value,
        camera: { fov: 48, position: [0, 0, 15] },
        maxPixelRatio: 1,
        antialias: false,
        maxFps: 30,
    })
    if (!stage) return

    field = createNeuralField(stage.scene, { count: nodeBudget(window.innerWidth) })
    field.applyTheme(stage.dark)
    stage.onTheme(dark => field?.applyTheme(dark))

    function update({ elapsed, reducedMotion }: { elapsed: number; reducedMotion: boolean }): void {
        if (!stage || !field) return
        if (reducedMotion) {
            field.update(0, { x: 0, y: 0 })
            return
        }
        pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * .03
        pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * .03
        field.update(elapsed, pointerCurrent)
    }

    stage.onFrame(update)
    window.addEventListener('pointermove', trackPointer, { passive: true })
    document.documentElement.classList.add('neural-ready')
    ready.value = true
    stage.requestRender()
}

function teardown(): void {
    window.removeEventListener('pointermove', trackPointer)
    document.documentElement.classList.remove('neural-ready')
    field?.dispose()
    field = null
    stage?.dispose()
    stage = null
    ready.value = false
    pointerTarget.x = pointerTarget.y = pointerCurrent.x = pointerCurrent.y = 0
    // WebGL 上下文被强制释放后同一个 canvas 无法复用，重建元素再初始化。
    canvasKey.value += 1
}

function mediaChanged(): void {
    if (shouldRender()) void build()
    else teardown()
}

onMounted(() => {
    media = window.matchMedia('(min-width: 900px)')
    media.addEventListener('change', mediaChanged)
    if (media.matches) void build()
})

onBeforeUnmount(() => {
    disposed = true
    media?.removeEventListener('change', mediaChanged)
    teardown()
})
</script>

<style scoped>
.neural-backdrop {
    position: fixed;
    inset: 0;
    z-index: -1;
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    transition: opacity 1.2s ease;
    /* 固定全屏层做独立合成，避免滚动时重排。 */
    contain: strict;
}
.neural-backdrop.is-ready { opacity: .92; }
:global(html.dark) .neural-backdrop.is-ready { opacity: 1; }
.neural-backdrop__canvas { display: block; width: 100%; height: 100%; }
@media (prefers-reduced-motion: reduce) {
    .neural-backdrop { transition: none; }
}
</style>
