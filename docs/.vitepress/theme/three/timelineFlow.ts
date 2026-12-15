import * as THREE from 'three'
import { SPACE_COLOR } from './tokens.ts'

/**
 * 在不改变底线几何的前提下叠加一束沿线移动的光；快速切换时从光束当前位置继续。
 * @param curve 底线几何，顶点从最早年份按时间顺序均匀排列。
 * @param glow 光束前端使用的辉光贴图。
 * @param initial 初始年份在曲线上的位置（0 到 1）。
 * @returns 光效对象及逐帧更新入口。
 */
export function createTimelineFlow(curve: THREE.BufferGeometry, glow: THREE.Texture, initial: number) {
    const geometry = curve.clone()
    const positions = geometry.getAttribute('position')
    const segments = positions.count - 1
    geometry.setAttribute('railProgress', new THREE.Float32BufferAttribute(
        Array.from({ length: positions.count }, (_, index) => index / segments), 1,
    ))
    const material = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
            color: { value: new THREE.Color(SPACE_COLOR.teal) },
            start: { value: initial },
            head: { value: initial },
            direction: { value: 1 },
            strength: { value: 0 },
        },
        vertexShader: `
            attribute float railProgress;
            varying float vProgress;
            void main() {
                vProgress = railProgress;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 color;
            uniform float start, head, direction, strength;
            varying float vProgress;
            void main() {
                float distanceBehind = (head - vProgress) * direction;
                float distanceFromStart = (vProgress - start) * direction;
                float tail = (1.0 - smoothstep(0.0, 0.13, distanceBehind));
                float beam = step(0.0, distanceBehind) * step(0.0, distanceFromStart) * tail;
                gl_FragColor = vec4(mix(color, vec3(1.0), tail * 0.6), beam * strength);
                #include <colorspace_fragment>
            }
        `,
    })
    const line = new THREE.Line(geometry, material)
    const tip = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glow, color: 0xa6fff2, transparent: true, opacity: 0,
        depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    tip.scale.set(1.05, 1.05, 1)
    const object = new THREE.Group()
    object.add(line, tip)
    object.visible = false
    let from = initial
    let to = initial
    let head = initial
    let started = 0
    let duration = 0
    const nextVertex = new THREE.Vector3()

    /**
     * 更新光束位置与亮度；到站后淡出，减少动效时只保留静态年份状态。
     * @param target 选中年份在曲线上的位置（0 到 1）。
     * @param elapsed 舞台累计时间（秒）。
     * @param reducedMotion 是否禁用过渡动画。
     */
    function update(target: number, elapsed: number, reducedMotion: boolean): void {
        if (reducedMotion) {
            from = to = head = target
            object.visible = false
            return
        }
        if (target !== to) {
            from = head
            to = target
            started = elapsed
            duration = .32 + Math.abs(to - from) * .48
            material.uniforms.start.value = from
            material.uniforms.direction.value = Math.sign(to - from)
        }
        if (from === to || elapsed >= started + duration + .22) {
            head = to
            object.visible = false
            return
        }
        const age = elapsed - started
        head = THREE.MathUtils.lerp(from, to, THREE.MathUtils.smoothstep(age, 0, duration))
        const strength = THREE.MathUtils.smoothstep(age, 0, .08) * (1 - THREE.MathUtils.smoothstep(age, duration, duration + .22))
        object.visible = true
        material.uniforms.head.value = head
        material.uniforms.strength.value = strength
        const offset = head * segments
        const vertex = Math.floor(offset)
        tip.position.fromBufferAttribute(positions, vertex)
        tip.position.lerp(nextVertex.fromBufferAttribute(positions, Math.min(vertex + 1, segments)), offset - vertex)
        tip.material.opacity = strength
    }

    return { object, update }
}
