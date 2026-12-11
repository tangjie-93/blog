import * as THREE from 'three'
import { createGlowTexture, disposeObject } from './spaceStage'
import { createNeuralTopology } from './neuralTopology'
import { SPACE_COLOR, SPACE_INK } from './tokens'

export interface NeuralFieldOptions {
    /** 节点数量，默认按桌面宽度取中档。 */
    count?: number
    seed?: number
}

export interface NeuralField {
    /** 每帧推进：节点漂移、光纤脉冲与视差旋转都在这里完成。 */
    update(elapsed: number, pointer: { x: number; y: number }): void
    /** 主题切换只重刷材质，不重建几何。 */
    applyTheme(dark: boolean): void
    dispose(): void
}

interface Pulse {
    sprite: THREE.Sprite
    edge: number
    speed: number
    offset: number
    colorIndex: number
}

/**
 * 全局背景的三维神经网络：团簇节点、就近连线与沿边流动的信号脉冲。
 * 场景刻意保持低对比度，固定在内容之下，不参与交互。
 */
export function createNeuralField(scene: THREE.Scene, options: NeuralFieldOptions = {}): NeuralField {
    const topology = createNeuralTopology(options.count ?? 140, options.seed)
    const total = topology.positions.length / 3
    const edgeCount = topology.edges.length / 2
    const glow = createGlowTexture()

    const palettes = {
        dark: [new THREE.Color(SPACE_COLOR.teal), new THREE.Color(SPACE_COLOR.blue), new THREE.Color(SPACE_COLOR.violet)],
        light: [new THREE.Color(SPACE_INK.teal), new THREE.Color(SPACE_INK.blue), new THREE.Color(SPACE_INK.violet)],
    }
    let palette = palettes.dark

    // 基准坐标保持不变，每帧在基准上做正弦漂移，避免形状逐渐发散。
    const basePositions = new Float32Array(topology.positions)
    const livePositions = new Float32Array(basePositions)
    const phase = new Float32Array(total)
    const speed = new Float32Array(total)
    const amplitude = new Float32Array(total)
    for (let index = 0; index < total; index++) {
        phase[index] = (topology.colorIndex[index] / 3 + index * .618) * Math.PI * 2
        speed[index] = .16 + (index % 7) * .022
        amplitude[index] = .16 + (index % 5) * .045
    }

    const group = new THREE.Group()
    scene.add(group)

    // 节点：使用辉光贴图的点精灵，颜色由所属团簇决定。
    const pointGeometry = new THREE.BufferGeometry()
    const pointPositions = new THREE.BufferAttribute(livePositions, 3)
    pointPositions.setUsage(THREE.DynamicDrawUsage)
    const pointColors = new THREE.Float32BufferAttribute(new Float32Array(total * 3), 3)
    pointGeometry.setAttribute('position', pointPositions)
    pointGeometry.setAttribute('color', pointColors)
    const pointMaterial = new THREE.PointsMaterial({
        map: glow,
        size: .36,
        sizeAttenuation: true,
        transparent: true,
        opacity: .8,
        depthWrite: false,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
    })
    const points = new THREE.Points(pointGeometry, pointMaterial)
    group.add(points)

    // 连线：顶点颜色跟随两端节点，位置每帧重算，形成呼吸般的网络。
    const lineGeometry = new THREE.BufferGeometry()
    const linePositionsArray = new Float32Array(edgeCount * 6)
    const linePositions = new THREE.BufferAttribute(linePositionsArray, 3)
    linePositions.setUsage(THREE.DynamicDrawUsage)
    const lineColors = new THREE.Float32BufferAttribute(new Float32Array(edgeCount * 6), 3)
    lineGeometry.setAttribute('position', linePositions)
    lineGeometry.setAttribute('color', lineColors)
    const lineMaterial = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: .3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    })
    const lines = new THREE.LineSegments(lineGeometry, lineMaterial)
    group.add(lines)

    // 中枢节点额外套一层辉光，让网络有“算力节点”的视觉重心。
    const hubs = Array.from({ length: total }, (_, index) => index)
        .filter(index => topology.scale[index] > 1.6)
        .map(index => {
            const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: glow,
                transparent: true,
                opacity: .45,
                depthWrite: false,
                blending: THREE.AdditiveBlending,
            }))
            sprite.scale.setScalar(2.1)
            group.add(sprite)
            return { index, sprite }
        })

    // 沿部分连线往返的信号脉冲，是整幅网络唯一的“高速运动”。
    const pulseStep = Math.max(1, Math.floor(edgeCount / 16))
    const pulses: Pulse[] = []
    for (let edge = 0; edge < edgeCount; edge += pulseStep) {
        if (pulses.length >= 16) break
        const colorIndex = topology.colorIndex[topology.edges[edge * 2]]
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glow,
            transparent: true,
            opacity: .9,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }))
        sprite.scale.setScalar(.72)
        group.add(sprite)
        pulses.push({ sprite, edge, speed: .12 + (edge % 5) * .035, offset: (edge % 11) / 11, colorIndex })
    }

    // 两团柔和光斑补足纵深；面积压小，避免大面积加色混合吃填充率。
    const patches = [
        { position: [-8, -1.6, -7] as const, scale: 15, color: 1 },
        { position: [7, 3.2, -8] as const, scale: 17, color: 2 },
    ].map(({ position, scale, color }) => {
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
            map: glow,
            transparent: true,
            opacity: .12,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
        }))
        sprite.position.set(position[0], position[1], position[2])
        sprite.scale.set(scale, scale * .6, 1)
        group.add(sprite)
        return { sprite, color }
    })

    function paintColors(dark: boolean): void {
        palette = dark ? palettes.dark : palettes.light
        for (let index = 0; index < total; index++) {
            const color = palette[topology.colorIndex[index]]
            pointColors.setXYZ(index, color.r, color.g, color.b)
        }
        pointColors.needsUpdate = true
        for (let edge = 0; edge < edgeCount; edge++) {
            const a = topology.edges[edge * 2]
            const b = topology.edges[edge * 2 + 1]
            const start = palette[topology.colorIndex[a]]
            const end = palette[topology.colorIndex[b]]
            lineColors.setXYZ(edge * 2, start.r, start.g, start.b)
            lineColors.setXYZ(edge * 2 + 1, end.r, end.g, end.b)
        }
        lineColors.needsUpdate = true
        hubs.forEach(({ index, sprite }) => sprite.material.color.copy(palette[topology.colorIndex[index]]))
        pulses.forEach(pulse => pulse.sprite.material.color.copy(palette[pulse.colorIndex]))
        patches.forEach(({ sprite, color }) => sprite.material.color.copy(palette[color]))
    }

    function applyTheme(dark: boolean): void {
        const blending = dark ? THREE.AdditiveBlending : THREE.NormalBlending
        paintColors(dark)
        pointMaterial.blending = blending
        pointMaterial.opacity = dark ? .8 : .5
        lineMaterial.blending = blending
        lineMaterial.opacity = dark ? .3 : .16
        hubs.forEach(({ sprite }) => {
            sprite.material.blending = blending
            sprite.material.opacity = dark ? .45 : .2
        })
        pulses.forEach(pulse => {
            pulse.sprite.material.blending = blending
            pulse.sprite.material.opacity = dark ? .9 : .5
        })
        patches.forEach(({ sprite }) => {
            sprite.material.blending = blending
            sprite.material.opacity = dark ? .12 : .05
        })
    }

    function update(elapsed: number, pointer: { x: number; y: number }): void {
        for (let index = 0; index < total; index++) {
            const offset = index * 3
            livePositions[offset] = basePositions[offset] + Math.sin(elapsed * speed[index] + phase[index]) * amplitude[index]
            livePositions[offset + 1] = basePositions[offset + 1] + Math.cos(elapsed * speed[index] * .8 + phase[index]) * amplitude[index]
            livePositions[offset + 2] = basePositions[offset + 2] + Math.sin(elapsed * speed[index] * .6 + phase[index] * 1.7) * amplitude[index] * .7
        }
        pointPositions.needsUpdate = true

        for (let edge = 0; edge < edgeCount; edge++) {
            const a = topology.edges[edge * 2] * 3
            const b = topology.edges[edge * 2 + 1] * 3
            const target = edge * 6
            linePositionsArray[target] = livePositions[a]
            linePositionsArray[target + 1] = livePositions[a + 1]
            linePositionsArray[target + 2] = livePositions[a + 2]
            linePositionsArray[target + 3] = livePositions[b]
            linePositionsArray[target + 4] = livePositions[b + 1]
            linePositionsArray[target + 5] = livePositions[b + 2]
        }
        linePositions.needsUpdate = true

        hubs.forEach(({ index, sprite }) => {
            const offset = index * 3
            sprite.position.set(livePositions[offset], livePositions[offset + 1], livePositions[offset + 2])
        })

        pulses.forEach(pulse => {
            const a = topology.edges[pulse.edge * 2] * 3
            const b = topology.edges[pulse.edge * 2 + 1] * 3
            const progress = (elapsed * pulse.speed + pulse.offset) % 1
            const fade = Math.sin(progress * Math.PI)
            pulse.sprite.position.set(
                livePositions[a] + (livePositions[b] - livePositions[a]) * progress,
                livePositions[a + 1] + (livePositions[b + 1] - livePositions[a + 1]) * progress,
                livePositions[a + 2] + (livePositions[b + 2] - livePositions[a + 2]) * progress,
            )
            pulse.sprite.material.opacity = (pulse.sprite.material.blending === THREE.AdditiveBlending ? .9 : .5) * fade
        })

        // 整体缓慢摆动配合指针视差，制造景深感而不移动相机。
        group.rotation.y = Math.sin(elapsed * .05) * .05 + pointer.x * .06
        group.rotation.x = Math.sin(elapsed * .04) * .025 - pointer.y * .04
    }

    applyTheme(true)
    update(0, { x: 0, y: 0 })

    return {
        update,
        applyTheme,
        dispose(): void {
            scene.remove(group)
            disposeObject(group)
        },
    }
}
