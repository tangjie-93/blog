import type { ArticleGraph, ArticleGraphNode } from '../../../src/types/articleGraph.ts'
import { SPACE_HUE } from './three/tokens.ts'

/** 与 WebGL 场景共用的运动基准，脑图直接复用同一份参数。 */
export { SPACE_MOTION } from './three/tokens.ts'

export interface Vector3 { x: number; y: number; z: number }
export interface NeuralNode extends ArticleGraphNode { position: Vector3; hue: number }
export interface NeuralFiber { id: string; target: NeuralNode; points: Vector3[]; trunk: boolean; phase: number }
export interface NeuralScene { nodes: NeuralNode[]; fibers: NeuralFiber[] }

/** Stable local noise: filtering and rendering never mutate the article index. */
export function neuralNoise(id: string): number {
    let hash = 2166136261
    for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
    return (hash >>> 0) / 4294967296
}

/** Avalanche nearby seeds so star coordinates do not align into artificial bands. */
export function spaceNoise(id: string): number {
    let value = Math.floor(neuralNoise(id) * 4294967296)
    value = Math.imul(value ^ (value >>> 16), 0x7feb352d)
    value = Math.imul(value ^ (value >>> 15), 0x846ca68b)
    return ((value ^ (value >>> 16)) >>> 0) / 4294967296
}

export interface SpaceStar { x: number; y: number; layer: number; radius: number; alpha: number; hue: number; phase: number }

/** Decorative stars are not knowledge nodes; three depth layers have independent parallax. */
export function createDeepSpaceField(): SpaceStar[] {
    return Array.from({ length: 480 }, (_, index) => {
        const layer = index < 340 ? 0 : index < 450 ? 1 : 2
        const noise = (key: string) => spaceNoise(`deep-space:${index}:${key}`)
        return {
            x: noise('x'), y: noise('y'), layer,
            radius: [.35, .65, 1.05][layer] + noise('radius') * .4,
            alpha: [.16, .32, .58][layer] + noise('light') * .18,
            hue: noise('color') > .9 ? 38 : SPACE_HUE.star + noise('blue') * 22,
            phase: noise('phase') * Math.PI * 2,
        }
    })
}

export function projectSpaceStar(star: SpaceStar, width: number, height: number, yaw: number, pitch: number): { x: number; y: number } {
    const parallax = [5, 15, 32][star.layer]
    const wrap = (value: number, extent: number) => ((value % extent) + extent) % extent
    return {
        x: wrap(star.x * width + Math.sin(yaw) * parallax, width),
        y: wrap(star.y * height + Math.sin(pitch) * parallax, height),
    }
}

function mix(a: Vector3, b: Vector3, t: number): Vector3 {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }
}

/** Sample a genuine 3D axon, with shared initial tangents for dendritic branching. */
function fiber(a: Vector3, b: Vector3, c: Vector3, d: Vector3): Vector3[] {
    return Array.from({ length: 19 }, (_, index) => {
        const t = index / 18, s = 1 - t
        return {
            x: s ** 3 * a.x + 3 * s * s * t * b.x + 3 * s * t * t * c.x + t ** 3 * d.x,
            y: s ** 3 * a.y + 3 * s * s * t * b.y + 3 * s * t * t * c.y + t ** 3 * d.y,
            z: s ** 3 * a.z + 3 * s * s * t * b.z + 3 * s * t * t * c.z + t ** 3 * d.z,
        }
    })
}

export function createNeuralScene(graph: ArticleGraph): NeuralScene {
    const parents = graph.nodes.filter(node => node.kind === 'category')
    const positions = new Map<string, Vector3>()
    positions.set('root', { x: 0, y: 20, z: 20 })
    parents.forEach((node, index) => {
        // A folded, two-lobed ellipsoid instead of a flat radial diagram.
        const latitude = 1 - 2 * (index + .5) / parents.length
        const angle = index * 2.399963229728653
        const radius = Math.sqrt(1 - latitude * latitude)
        const x = Math.cos(angle) * radius
        positions.set(node.id, parents.length === 1 ? { x: -90, y: -35, z: 35 } : {
            x: x * 295 + Math.sign(x) * 48,
            y: latitude * 215,
            z: Math.sin(angle) * radius * 205,
        })
    })
    const nodes = graph.nodes.map((node): NeuralNode => {
        let position = positions.get(node.id)
        if (!position) {
            const parent = positions.get(`category:${node.category}`) ?? { x: 0, y: 0, z: 0 }
            const angle = neuralNoise(`${node.id}:angle`) * Math.PI * 2
            const latitude = neuralNoise(`${node.id}:latitude`) * 2 - 1
            const radius = Math.sqrt(1 - latitude * latitude)
            const spread = parents.length === 1 ? 260 : 55 + neuralNoise(`${node.id}:spread`) * 75
            position = {
                x: parent.x + Math.cos(angle) * radius * spread * 1.15,
                y: parent.y + latitude * spread * .85,
                z: parent.z + Math.sin(angle) * radius * spread,
            }
        }
        return { ...node, position, hue: node.kind === 'root' ? SPACE_HUE.root : node.kind === 'category' ? SPACE_HUE.category + neuralNoise(node.id) * SPACE_HUE.categoryRange : SPACE_HUE.leaf + neuralNoise(node.category || node.id) * SPACE_HUE.leafRange }
    })
    const byId = new Map(nodes.map(node => [node.id, node]))
    const fibers = graph.edges.map(edge => {
        const source = byId.get(edge.source.id)!, target = byId.get(edge.target.id)!
        const a = source.position, d = target.position
        const trunk = target.kind === 'category'
        const bend = neuralNoise(`${source.id}:bend`) * 2 - 1
        const b = trunk ? { x: d.x * .28, y: 60 + d.y * .1, z: 65 + d.z * .22 } : {
            x: a.x * 1.08 + 14 * bend,
            y: a.y - 26,
            z: a.z + 24,
        }
        const c = mix(b, d, .65)
        c.y -= trunk ? 45 : 16
        c.z += bend * (trunk ? 70 : 28)
        return { id: edge.id, target, trunk, points: fiber(a, b, c, d), phase: neuralNoise(edge.id) }
    })
    return { nodes, fibers }
}

/** Camera rotation and perspective are shared by fibers, somata and DOM hit targets. */
export function projectNeuron(point: Vector3, yaw: number, pitch: number, scale: number): Vector3 & { depth: number } {
    const x = point.x * Math.cos(yaw) + point.z * Math.sin(yaw)
    const z = point.z * Math.cos(yaw) - point.x * Math.sin(yaw)
    const y = point.y * Math.cos(pitch) - z * Math.sin(pitch)
    const depth = point.y * Math.sin(pitch) + z * Math.cos(pitch)
    const perspective = 1000 / (1000 - depth)
    return { x: x * perspective * scale, y: y * perspective * scale, z: depth, depth: perspective }
}
