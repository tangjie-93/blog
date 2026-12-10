import * as THREE from 'three'
import { createGlowTexture, createOrbit, createSpaceStage, createStarField, projectPoint, type SpaceStage } from './spaceStage'
import { SPACE_COLOR, SPACE_MOTION } from './tokens'

export interface RelationNode {
    url: string
    /** 共同标签数量，决定星点大小与连线亮度。 */
    strength: number
    /** 有共同标签时为强关联，仅同专题时为弱关联。 */
    shared: boolean
}

export interface RelationOrbHandle {
    dispose(): void
    /** 列表悬停时同步高亮对应星点，传入空值取消。 */
    highlight(url: string | null): void
}

/** 同一 URL 每次得到相同扰动，避免刷新后构图跳变。 */
function hash(value: string, channel: string): number {
    let result = 2166136261
    for (const char of `${value}:${channel}`) result = Math.imul(result ^ char.charCodeAt(0), 16777619)
    return ((result >>> 0) % 10000) / 10000
}

/**
 * 在当前文章周围生成三维关联球：中心为本文，外围星点为关联文章。
 * 只创建一次场景，交互仅改变旋转与高亮，不重建几何体。
 */
export function mountRelationOrb(canvas: HTMLCanvasElement, nodes: RelationNode[], onHover: (url: string | null) => void): RelationOrbHandle | null {
    const stage = createSpaceStage({ canvas, camera: { fov: 40, position: [0, .25, 7.1] }, maxPixelRatio: 1.6 })
    if (!stage) return null
    // 文末面板又宽又扁，按包围盒取景后再横向铺开，窄屏与宽屏都能看清关联结构。
    stage.setFrame({ width: 7.2, height: 5.8, padding: 1.04 })
    const glow = createGlowTexture()
    const group = new THREE.Group()
    stage.scene.add(group)
    const teal = new THREE.Color(SPACE_COLOR.teal)
    const blue = new THREE.Color(SPACE_COLOR.blue)

    const core = new THREE.Group()
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: teal, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }))
    halo.scale.set(2.5, 2.5, 1)
    const nucleus = new THREE.Mesh(new THREE.SphereGeometry(.24, 18, 18), new THREE.MeshBasicMaterial({ color: 0xe9fffb }))
    const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(.72, 1), new THREE.MeshBasicMaterial({ color: SPACE_COLOR.teal, wireframe: true, transparent: true, opacity: .22 }))
    const coreRing = createOrbit(1.2, SPACE_COLOR.blue, .32)
    coreRing.rotation.set(1.2, .3, .2)
    core.add(halo, nucleus, shell, coreRing)
    group.add(core)

    const sprites = new Map<string, THREE.Sprite>()
    const edgePositions: number[] = []
    const edgeColors: number[] = []
    const strengthOf = new Map<string, number>()
    nodes.forEach((node, index) => {
        // 球面均分角度，再按 URL 扰动半径与高度，避免形成完美环。
        const angle = index / Math.max(nodes.length, 1) * Math.PI * 2 + (hash(node.url, 'angle') - .5) * .5
        const lift = (hash(node.url, 'lift') - .5) * 3.4
        const radius = 2.2 + hash(node.url, 'radius') * .65
        const position = new THREE.Vector3(Math.cos(angle) * radius, lift * .66, Math.sin(angle) * radius)
        const color = node.shared ? teal : blue
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }))
        const size = .26 + Math.min(node.strength, 3) * .075
        sprite.position.copy(position)
        sprite.scale.setScalar(size)
        group.add(sprite)
        sprites.set(node.url, sprite)
        strengthOf.set(node.url, size)

        edgePositions.push(0, 0, 0, position.x, position.y, position.z)
        const edgeColor = color.clone().multiplyScalar(node.shared ? .5 : .3)
        edgeColors.push(edgeColor.r, edgeColor.g, edgeColor.b, color.r * .8, color.g * .8, color.b * .8)

        const tick = new THREE.Mesh(new THREE.SphereGeometry(.055 + Math.min(node.strength, 3) * .012, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9 }))
        tick.position.copy(position)
        group!.add(tick)
    })

    const edges = new THREE.LineSegments(
        new THREE.BufferGeometry()
            .setAttribute('position', new THREE.Float32BufferAttribute(edgePositions, 3))
            .setAttribute('color', new THREE.Float32BufferAttribute(edgeColors, 3)),
        new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }),
    )
    group.add(edges)

    const dust = createStarField(140, 6.5, [1, .9, 1], .45)
    stage.scene.add(dust)

    let yaw = -.35
    let pitch = .16
    let focus = ''
    let dragging: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null = null
    let hoverUrl: string | null = null
    let disposed = false

    function setHover(url: string | null): void {
        if (hoverUrl === url) return
        hoverUrl = url
        onHover(url)
        stage!.requestRender()
    }

    function pick(event: PointerEvent): string | null {
        let nearest: string | null = null
        let distance = 22
        const world = new THREE.Vector3()
        for (const [url, sprite] of sprites) {
            sprite.getWorldPosition(world)
            const projected = projectPoint(world, stage!.camera, stage!.width, stage!.height)
            if (!projected.onScreen) continue
            const current = Math.hypot(projected.x - event.offsetX, projected.y - event.offsetY)
            if (current < distance) { distance = current; nearest = url }
        }
        return nearest
    }

    function onPointerMove(event: PointerEvent): void {
        if (!dragging) {
            setHover(pick(event))
            return
        }
        if (!dragging.moved && Math.hypot(event.clientX - dragging.startX, event.clientY - dragging.startY) < 5) return
        if (!dragging.moved) { dragging.moved = true; canvas.setPointerCapture(event.pointerId); setHover(null) }
        yaw += (event.clientX - dragging.x) * .007
        pitch = Math.max(-1, Math.min(.9, pitch + (event.clientY - dragging.y) * .005))
        dragging.x = event.clientX
        dragging.y = event.clientY
        stage!.requestRender()
    }
    function onPointerDown(event: PointerEvent): void {
        if (event.button !== 0) return
        dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false }
    }
    function onPointerUp(event: PointerEvent): void {
        if (dragging && canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
        dragging = null
    }
    function onPointerLeave(): void { setHover(null) }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointercancel', onPointerUp)
    canvas.addEventListener('pointerleave', onPointerLeave)

    stage.onFrame(({ elapsed, delta, reducedMotion }) => {
        const stretch = Math.min(1.38, Math.max(1, stage!.aspect / 3))
        group.scale.x += (stretch - group.scale.x) * .12
        if (!reducedMotion) {
            if (!dragging && !hoverUrl && !focus) yaw += delta * SPACE_MOTION.orbSpin
            dust.rotation.y = elapsed * SPACE_MOTION.dustDrift
            core.rotation.y = elapsed * .25
            coreRing.rotation.z = .2 + elapsed * .12
        }
        group.rotation.y += (yaw - group.rotation.y) * .16
        group.rotation.x += (pitch - group.rotation.x) * .16
        for (const [url, sprite] of sprites) {
            const active = focus === url || hoverUrl === url
            const base = strengthOf.get(url) ?? .3
            sprite.scale.setScalar(base * (active ? 1.6 : 1))
            sprite.material.opacity = active ? 1 : .88
        }
    })

    return {
        dispose() {
            if (disposed) return
            disposed = true
            canvas.removeEventListener('pointerdown', onPointerDown)
            canvas.removeEventListener('pointermove', onPointerMove)
            canvas.removeEventListener('pointerup', onPointerUp)
            canvas.removeEventListener('pointercancel', onPointerUp)
            canvas.removeEventListener('pointerleave', onPointerLeave)
            stage!.dispose()
        },
        highlight(url) {
            focus = url ?? ''
            stage?.requestRender()
        },
    }
}
