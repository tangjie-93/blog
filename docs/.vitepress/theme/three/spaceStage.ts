import * as THREE from 'three'

export interface SpaceStageOptions {
    canvas: HTMLCanvasElement
    /** 固定机位，场景按构图自行决定视野。 */
    camera?: { fov?: number; near?: number; far?: number; position?: [number, number, number] }
    maxPixelRatio?: number
    /** 关闭 MSAA；全屏装饰背景用软辉光，不需要抗锯齿。 */
    antialias?: boolean
    /** 帧率上限；0 表示跟随显示器刷新率。 */
    maxFps?: number
}

export interface SpaceFrame {
    stage: SpaceStage
    /** 静态渲染（减少动效）时保持 0。 */
    elapsed: number
    delta: number
    reducedMotion: boolean
}

export interface SpaceStage {
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    readonly width: number
    readonly height: number
    readonly aspect: number
    /** 机位所在平面能看到的画面尺寸（世界单位），用于按比例摆放内容。 */
    readonly viewWidth: number
    readonly viewHeight: number
    readonly reducedMotion: boolean
    /** 当前是否深色主题，场景据此切换材质。 */
    readonly dark: boolean
    /** 主题切换时回调，返回是否深色。 */
    onTheme(listener: (dark: boolean) => void): void
    /** 面板尺寸变化时回调，便于按新画面比例重排构图。 */
    onResize(listener: (width: number, height: number) => void): void
    /** 声明内容包围盒，舞台按“完整可见”重新计算机位，尺寸变化时自动重算。 */
    setFrame(extent: { width: number; height: number; padding?: number }): void
    /** 机位缩放系数，1 为适配距离。 */
    setZoom(factor: number): void
    /** 每帧回调；回调结束后由舞台统一渲染。 */
    onFrame(listener: (frame: SpaceFrame) => void): void
    requestRender(): void
    resize(): void
    setPaused(value: boolean): void
    dispose(): void
}

/**
 * 建立只在浏览器运行的三维舞台：统一处理尺寸、像素比、可见性、
 * 减少动效与 WebGL 上下文回收，场景组件只负责搭建对象和动画。
 */
export function createSpaceStage(options: SpaceStageOptions): SpaceStage | null {
    if (typeof window === 'undefined') return null
    const { canvas, camera: cameraOptions = {}, maxPixelRatio = 1.75, antialias = true, maxFps = 0 } = options
    let renderer: THREE.WebGLRenderer
    try {
        renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias, powerPreference: 'high-performance' })
    } catch {
        return null
    }
    renderer.setClearColor(0x000000, 0)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.NoToneMapping

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(cameraOptions.fov ?? 46, 1, cameraOptions.near ?? .1, cameraOptions.far ?? 160)
    const home = cameraOptions.position ?? [0, 0, 10]
    camera.position.set(home[0], home[1], home[2])
    camera.lookAt(0, 0, 0)

    const listeners = new Set<(frame: SpaceFrame) => void>()
    const themeListeners = new Set<(dark: boolean) => void>()
    const resizeListeners = new Set<(width: number, height: number) => void>()
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let reducedMotion = media.matches
    let dark = document.documentElement.classList.contains('dark')
    let frameExtent: { width: number; height: number; padding: number } | null = null
    let zoom = 1
    let width = 0
    let height = 0
    let frame = 0
    let last = 0
    let elapsed = 0
    let paused = false
    let visible = true
    const minFrameTime = maxFps > 0 ? 1000 / maxFps : 0

    function render(delta: number): void {
        if (!width || !height) return
        if (!reducedMotion) elapsed += delta
        const payload: SpaceFrame = { stage, elapsed, delta, reducedMotion }
        for (const listener of listeners) listener(payload)
        renderer.render(scene, camera)
    }

    /** 单帧调度既服务拖动等即时重绘，也避免与动画循环重复排队。 */
    function animate(timestamp: number): void {
        frame = 0
        if (paused || !visible || document.hidden) return
        // 背景类场景不需要满帧刷新：未到间隔就跳过这一帧，但继续排队。
        if (minFrameTime && last && timestamp - last < minFrameTime - 1) {
            frame = requestAnimationFrame(animate)
            return
        }
        const delta = last ? Math.min((timestamp - last) / 1000, .05) : 1 / 60
        last = timestamp
        render(delta)
        if (!reducedMotion) frame = requestAnimationFrame(animate)
    }

    function start(): void {
        if (frame || paused || !visible || document.hidden || !width || !height) return
        if (reducedMotion) { render(0); return }
        frame = requestAnimationFrame(animate)
    }

    function stop(): void {
        if (frame) cancelAnimationFrame(frame)
        frame = 0
        last = 0
    }

    function requestRender(): void {
        if (paused || !visible || document.hidden) return
        if (!reducedMotion && frame) return
        render(0)
    }

    /** 按内容包围盒取“完整可见”的机位：宽、高都参与计算，窄面板不会裁切。 */
    function applyFraming(): void {
        if (!frameExtent || !width || !height) return
        const halfFov = camera.fov * Math.PI / 360
        const byHeight = (frameExtent.height / 2) / Math.tan(halfFov)
        const byWidth = (frameExtent.width / 2) / Math.tan(Math.atan(Math.tan(halfFov) * (width / height)))
        camera.position.z = Math.max(byHeight, byWidth) * frameExtent.padding / zoom
    }

    function resize(): void {
        const box = canvas.parentElement
        const nextWidth = Math.round(canvas.clientWidth || box?.clientWidth || 0)
        const nextHeight = Math.round(canvas.clientHeight || box?.clientHeight || 0)
        if (!nextWidth || !nextHeight) return
        width = nextWidth
        height = nextHeight
        const ratio = Math.min(window.devicePixelRatio || 1, maxPixelRatio)
        renderer.setPixelRatio(ratio)
        renderer.setSize(width, height, false)
        camera.aspect = width / height
        camera.updateProjectionMatrix()
        applyFraming()
        for (const listener of resizeListeners) listener(width, height)
        requestRender()
    }

    function setPaused(value: boolean): void {
        if (paused === value) return
        paused = value
        if (paused) stop()
        else start()
    }

    function motionChanged(): void {
        reducedMotion = media.matches
        stop()
        start()
    }

    function visibilityChanged(): void {
        if (document.hidden) stop()
        else start()
    }

    function contextLost(event: Event): void {
        event.preventDefault()
        stop()
    }

    function contextRestored(): void {
        start()
    }

    /** 主题切换只重刷材质，不重建场景与上下文。 */
    const themeObserver = new MutationObserver(() => {
        const next = document.documentElement.classList.contains('dark')
        if (next === dark) return
        dark = next
        for (const listener of themeListeners) listener(dark)
        requestRender()
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

    const resizeObserver = new ResizeObserver(resize)
    if (canvas.parentElement) resizeObserver.observe(canvas.parentElement)
    const intersection = new IntersectionObserver(entries => {
        visible = entries[0]?.isIntersecting ?? true
        if (visible) start()
        else stop()
    })
    intersection.observe(canvas)
    media.addEventListener('change', motionChanged)
    document.addEventListener('visibilitychange', visibilityChanged)
    canvas.addEventListener('webglcontextlost', contextLost)
    canvas.addEventListener('webglcontextrestored', contextRestored)

    const stage: SpaceStage = {
        scene,
        camera,
        get width() { return width },
        get height() { return height },
        get aspect() { return height ? width / height : 1 },
        get viewHeight() { return 2 * Math.tan(camera.fov * Math.PI / 360) * Math.abs(camera.position.z) },
        get viewWidth() { return 2 * Math.tan(camera.fov * Math.PI / 360) * Math.abs(camera.position.z) * (height ? width / height : 1) },
        get reducedMotion() { return reducedMotion },
        get dark() { return dark },
        onTheme(listener) { themeListeners.add(listener) },
        onResize(listener) { resizeListeners.add(listener) },
        setFrame(extent) {
            frameExtent = { width: extent.width, height: extent.height, padding: extent.padding ?? 1.08 }
            applyFraming()
            requestRender()
        },
        setZoom(factor) {
            zoom = Math.max(.2, factor)
            applyFraming()
            requestRender()
        },
        onFrame(listener) { listeners.add(listener) },
        requestRender,
        resize,
        setPaused,
        dispose() {
            stop()
            listeners.clear()
            themeListeners.clear()
            resizeListeners.clear()
            themeObserver.disconnect()
            resizeObserver.disconnect()
            intersection.disconnect()
            media.removeEventListener('change', motionChanged)
            document.removeEventListener('visibilitychange', visibilityChanged)
            canvas.removeEventListener('webglcontextlost', contextLost)
            canvas.removeEventListener('webglcontextrestored', contextRestored)
            disposeObject(scene)
            renderer.dispose()
            renderer.forceContextLoss()
        },
    }

    resize()
    start()
    return stage
}

/** 释放场景内所有几何体、材质与贴图，路由切换时避免显存累积。 */
export function disposeObject(root: THREE.Object3D): void {
    root.traverse(object => {
        const mesh = object as THREE.Mesh
        mesh.geometry?.dispose()
        const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
        for (const material of materials) {
            for (const value of Object.values(material)) {
                if (value instanceof THREE.Texture) value.dispose()
            }
            material.dispose()
        }
    })
}

/** 生成中心白、边缘透明的辉光贴图，供精灵与点材质复用。 */
export function createGlowTexture(): THREE.CanvasTexture {
    const size = 128
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
    gradient.addColorStop(.16, 'rgba(222, 255, 250, .78)')
    gradient.addColorStop(.4, 'rgba(130, 214, 255, .22)')
    gradient.addColorStop(.72, 'rgba(96, 140, 255, .05)')
    gradient.addColorStop(1, 'rgba(70, 100, 220, 0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, size, size)
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return texture
}

/** 生成带随机色相的星点云；flatten 用于把星云压成合适的长宽比。 */
export function createStarField(count: number, radius: number, flatten: [number, number, number] = [1, 1, 1], opacity = .85): THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const color = new THREE.Color()
    for (let index = 0; index < count; index++) {
        const theta = Math.random() * Math.PI * 2
        const phi = Math.acos(2 * Math.random() - 1)
        const distance = radius * (.62 + Math.random() * .38)
        positions[index * 3] = Math.sin(phi) * Math.cos(theta) * distance * flatten[0]
        positions[index * 3 + 1] = Math.cos(phi) * distance * flatten[1]
        positions[index * 3 + 2] = Math.sin(phi) * Math.sin(theta) * distance * flatten[2]
        color.setHSL(.42 + Math.random() * .2, .28 + Math.random() * .32, .68 + Math.random() * .26)
        colors[index * 3] = color.r
        colors[index * 3 + 1] = color.g
        colors[index * 3 + 2] = color.b
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const material = new THREE.PointsMaterial({
        size: radius / 240,
        sizeAttenuation: true,
        transparent: true,
        opacity,
        depthWrite: false,
        vertexColors: true,
        blending: THREE.AdditiveBlending,
    })
    return new THREE.Points(geometry, material)
}

/** 轨道环作为三维空间的经纬参考，不接管任何交互。 */
export function createOrbit(radius: number, color: number, opacity: number, segments = 180): THREE.LineLoop<THREE.BufferGeometry, THREE.LineBasicMaterial> {
    const points = Array.from({ length: segments }, (_, index) => {
        const angle = index / segments * Math.PI * 2
        return new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius)
    })
    const geometry = new THREE.BufferGeometry().setFromPoints(points)
    const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
    return new THREE.LineLoop(geometry, material)
}

/** 世界坐标投影到画布像素，供 DOM 标签跟随三维节点。 */
export function projectPoint(point: THREE.Vector3, camera: THREE.PerspectiveCamera, width: number, height: number): { x: number; y: number; depth: number; onScreen: boolean } {
    const projected = point.clone().project(camera)
    return {
        x: (projected.x * .5 + .5) * width,
        y: (-projected.y * .5 + .5) * height,
        depth: projected.z,
        onScreen: projected.z > -1 && projected.z < 1,
    }
}
