<template>
    <div class="hero-space" :class="{ 'is-ready': ready }" aria-hidden="true">
        <canvas :key="canvasKey" ref="canvas" class="hero-space__canvas" />
        <span class="hero-space__scan" />
    </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, useTemplateRef, ref } from 'vue'
import type * as Three from 'three'
import type { SpaceStage } from '../three/spaceStage'
import { SPACE_COLOR, SPACE_INK, SPACE_LIGHT, SPACE_MOTION } from '../three/tokens'

const canvas = useTemplateRef<HTMLCanvasElement>('canvas')
const ready = ref(false)
const canvasKey = ref(0)
let stage: SpaceStage | null = null
let disposed = false
let media: MediaQueryList | undefined
const pointerTarget = { x: 0, y: 0 }
const pointerCurrent = { x: 0, y: 0 }

/** 首屏三维场景只在宽屏初始化，窄屏保留样式渐变，避免无谓的 GPU 开销。 */
function shouldRender(): boolean {
    return window.matchMedia('(min-width: 900px)').matches
}

/** 指针位置换算成相机视差目标，范围限制在画面内。 */
function trackPointer(event: PointerEvent): void {
    pointerTarget.x = (event.clientX / window.innerWidth - .5) * 1.2
    pointerTarget.y = (event.clientY / window.innerHeight - .5) * .6
}

async function build(): Promise<void> {
    if (disposed || !shouldRender() || !canvas.value) return
    const [{ createSpaceStage, createGlowTexture, createStarField, createOrbit }, THREE] = await Promise.all([
        import('../three/spaceStage'),
        import('three'),
    ])
    if (disposed || stage || !canvas.value) return
    stage = createSpaceStage({ canvas: canvas.value, camera: { fov: 42, position: [0, .35, 10] }, maxPixelRatio: 1.6 })
    if (!stage) return

    const glow = createGlowTexture()
    const teal = new THREE.Color(SPACE_COLOR.teal)
    const blue = new THREE.Color(SPACE_COLOR.blue)
    const violet = new THREE.Color(SPACE_COLOR.violet)
    const scene = stage.scene

    // 远景星尘压扁成横向带，贴合首屏的宽扁比例。
    const dust = createStarField(320, 22, [1.7, .42, 1], .8)
    dust.position.z = -7
    const nearStars = createStarField(90, 11, [1.4, .5, 1], .55)
    nearStars.position.z = 1
    scene.add(dust, nearStars)

    // 地平线：一段浅弧 + 大气辉光，制造“行星边缘”的纵深。
    const horizonPoints: Three.Vector3[] = []
    for (let index = 0; index <= 80; index++) {
        const angle = -0.62 + index / 80 * 1.24
        horizonPoints.push(new THREE.Vector3(Math.sin(angle) * 19, -18.4 + Math.cos(angle) * 19, -5))
    }
    const horizon = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(horizonPoints),
        new THREE.LineBasicMaterial({ color: SPACE_COLOR.teal, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: teal, transparent: true, opacity: .34, blending: THREE.AdditiveBlending, depthWrite: false }))
    halo.position.set(0, -1.1, -5)
    halo.scale.set(30, 4.6, 1)
    scene.add(horizon, halo)

    // 知识核心：线框球体 + 内芯 + 三条倾斜轨道。
    const core = new THREE.Group()
    core.position.set(2.4, .1, 0)
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: teal, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }))
    coreGlow.scale.set(5.2, 5.2, 1)
    const nucleus = new THREE.Mesh(
        new THREE.SphereGeometry(.42, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xe6fffb, transparent: true, opacity: .95 }),
    )
    const shell = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.55, 1),
        new THREE.MeshBasicMaterial({ color: SPACE_COLOR.teal, wireframe: true, transparent: true, opacity: .3 }),
    )
    core.add(coreGlow, nucleus, shell)
    const rings = [2.05, 2.65, 3.3].map((radius, index) => {
        const ring = createOrbit(radius, index === 1 ? SPACE_COLOR.blue : SPACE_COLOR.teal, .32 - index * .07)
        ring.rotation.set(.9 + index * .5, index * .7, .4 - index * .3)
        core.add(ring)
        return ring
    })
    scene.add(core)

    /**
     * 首屏是一条很扁的横幅：核心按画面宽度比例右移，窄屏整体缩小，
     * 保证它始终落在标题右侧的空档里，不会被按钮压住或在超宽屏跑偏。
     */
    function placeCore(): void {
        if (!stage) return
        core.position.x = Math.min(stage.viewWidth * .19, 30)
        core.scale.setScalar(Math.min(1.12, Math.max(.6, stage.aspect / 15)))
    }
    placeCore()
    stage.onResize(placeCore)

    // 七颗卫星对应首页七个知识专题，沿不同轨道缓慢公转。
    const satellites = Array.from({ length: 7 }, (_, index) => {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glow,
            color: index % 3 === 0 ? violet : index % 3 === 1 ? teal : blue,
            transparent: true,
            opacity: .95,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        }))
        sprite.scale.setScalar(.62 + (index % 3) * .16)
        core.add(sprite)
        return { sprite, radius: 2.2 + index * .26, tilt: .35 + index * .22, speed: .16 + index * .035, phase: index / 7 * Math.PI * 2 }
    })

    // 远处一颗暗淡的线框行星，增加层次而不抢主体。
    const planet = new THREE.Group()
    planet.position.set(-6.6, -1.5, -9)
    const planetMesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(2.4, 1),
        new THREE.MeshBasicMaterial({ color: SPACE_COLOR.haze, wireframe: true, transparent: true, opacity: .1 }),
    )
    planet.add(planetMesh)
    const planetRing = createOrbit(3.4, SPACE_COLOR.violet, .14)
    planetRing.rotation.set(1.05, .2, .5)
    planet.add(planetRing)
    scene.add(planet)

    /**
     * 浅色主题下加色混合会整片泛白，这里统一换成墨色 + 普通混合，
     * 让首屏三维场景呈现为“蓝图”质感而不是一颗过曝的光球。
     */
    function applyTheme(isDark: boolean): void {
        const blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending
        const starTint = isDark ? 0xffffff : SPACE_INK.star
        const themeTeal = isDark ? SPACE_COLOR.teal : SPACE_INK.teal
        const themeBlue = isDark ? SPACE_COLOR.blue : SPACE_INK.blue
        const themeViolet = isDark ? SPACE_COLOR.violet : SPACE_INK.violet
        dust.material.blending = blending
        dust.material.opacity = isDark ? .8 : SPACE_LIGHT.starOpacity
        dust.material.color.set(starTint)
        nearStars.material.blending = blending
        nearStars.material.opacity = isDark ? .55 : SPACE_LIGHT.starOpacity * .7
        nearStars.material.color.set(starTint)
        horizon.material.blending = blending
        horizon.material.color.set(themeTeal)
        horizon.material.opacity = isDark ? .55 : SPACE_LIGHT.lineOpacity
        halo.material.blending = blending
        halo.material.color.set(themeTeal)
        halo.material.opacity = isDark ? .34 : SPACE_LIGHT.glowOpacity
        coreGlow.material.blending = blending
        coreGlow.material.color.set(themeTeal)
        coreGlow.material.opacity = isDark ? .9 : SPACE_LIGHT.glowOpacity
        nucleus.material.color.set(isDark ? 0xe6fffb : SPACE_INK.core)
        nucleus.material.opacity = isDark ? .95 : .85
        shell.material.color.set(themeTeal)
        shell.material.opacity = isDark ? .3 : SPACE_LIGHT.lineOpacity
        rings.forEach((ring, index) => {
            ring.material.blending = blending
            ring.material.color.set(index === 1 ? themeBlue : themeTeal)
            ring.material.opacity = isDark ? .32 - index * .07 : SPACE_LIGHT.lineOpacity - index * .06
        })
        satellites.forEach(({ sprite }, index) => {
            sprite.material.blending = blending
            sprite.material.color.set(index % 3 === 0 ? themeViolet : index % 3 === 1 ? themeTeal : themeBlue)
            sprite.material.opacity = isDark ? .95 : SPACE_LIGHT.spriteOpacity
        })
        planetMesh.material.color.set(isDark ? SPACE_COLOR.haze : themeViolet)
        planetMesh.material.opacity = isDark ? .1 : .2
        planetRing.material.color.set(themeViolet)
        planetRing.material.opacity = isDark ? .14 : .26
    }
    applyTheme(stage.dark)
    stage.onTheme(applyTheme)

    function update(time: number): void {
        core.rotation.y = time * SPACE_MOTION.coreSpin
        core.rotation.x = Math.sin(time * .23) * .16
        shell.rotation.y = -time * .1
        rings.forEach((ring, index) => { ring.rotation.z = .4 - index * .3 + time * SPACE_MOTION.orbitSpin * (index + 1) })
        satellites.forEach(({ sprite, radius, tilt, speed, phase }) => {
            const angle = time * speed + phase
            sprite.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * Math.sin(tilt), Math.sin(angle) * radius * Math.cos(tilt))
        })
        dust.rotation.y = time * SPACE_MOTION.dustDrift
        nearStars.rotation.z = time * SPACE_MOTION.dustDrift * 1.5
        planet.rotation.y = time * .05
        pointerCurrent.x += (pointerTarget.x - pointerCurrent.x) * .045
        pointerCurrent.y += (pointerTarget.y - pointerCurrent.y) * .045
        stage!.camera.position.x = pointerCurrent.x
        stage!.camera.position.y = .35 + pointerCurrent.y
        stage!.camera.lookAt(0, 0, 0)
    }

    update(0)
    stage.onFrame(({ elapsed }) => update(elapsed))
    window.addEventListener('pointermove', trackPointer, { passive: true })
    ready.value = true
    stage.requestRender()
}

function teardown(): void {
    window.removeEventListener('pointermove', trackPointer)
    stage?.dispose()
    stage = null
    ready.value = false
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
.hero-space {
    position: absolute;
    inset: 0;
    z-index: 0;
    overflow: hidden;
    pointer-events: none;
    opacity: 0;
    transition: opacity .8s ease;
    mask-image: linear-gradient(90deg, transparent, rgba(0, 0, 0, .35) 38%, #000 72%);
}
/* 场景使用加色混合，浅色主题下自然退为微弱星尘，不额外压暗首屏底色。 */
.hero-space.is-ready { opacity: 1; }
.hero-space__canvas { display: block; width: 100%; height: 100%; }
.hero-space__scan {
    position: absolute;
    inset: 0;
    background: repeating-linear-gradient(0deg, rgba(120, 235, 220, .05) 0 1px, transparent 1px 3px);
    opacity: .5;
    mix-blend-mode: screen;
}
.hero-space__scan::after {
    content: '';
    position: absolute;
    top: 0;
    bottom: 0;
    width: 22%;
    background: linear-gradient(90deg, transparent, rgba(124, 255, 234, .1), transparent);
    animation: hero-scan 9s linear infinite;
}
@keyframes hero-scan {
    from { transform: translateX(-30%); }
    to { transform: translateX(480%); }
}
@media (prefers-reduced-motion: reduce) {
    .hero-space__scan::after { animation: none; }
}
</style>
