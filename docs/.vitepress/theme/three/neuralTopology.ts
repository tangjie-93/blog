/**
 * 全局神经网络背景的节点拓扑：只生成纯数据，不依赖 Three 或 DOM，
 * 便于单测，也保证每次首屏生成的网络形态一致。
 */
export interface NeuralTopology {
    /** 节点坐标，按 x/y/z 连续排列。 */
    positions: Float32Array
    /** 每个节点所属色板（0 青、1 蓝、2 紫）。 */
    colorIndex: Uint8Array
    /** 节点缩放：中枢节点更大，普通节点略有差异。 */
    scale: Float32Array
    /** 连线端点索引，按 [a, b, a, b, ...] 排列。 */
    edges: Uint32Array
}

/** 固定种子的伪随机数，保证服务端与客户端、多次访问之间形态一致。 */
function mulberry32(seed: number): () => number {
    let value = seed >>> 0
    return () => {
        value = (value + 0x6d2b79f5) >>> 0
        let result = Math.imul(value ^ (value >>> 15), 1 | value)
        result = (result + Math.imul(result ^ (result >>> 7), 61 | result)) ^ result
        return ((result ^ (result >>> 14)) >>> 0) / 4294967296
    }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

/** 三次均匀分布叠加成近似高斯，让节点团簇自然聚拢而不是均匀摊开。 */
function jitter(random: () => number, spread: number): number {
    return (random() + random() + random() - 1.5) * spread
}

export function createNeuralTopology(count = 140, seed = 20261210): NeuralTopology {
    const total = Math.max(24, Math.round(count))
    const random = mulberry32(seed)
    const clusterCount = Math.max(4, Math.round(total / 22))
    const centers = Array.from({ length: clusterCount }, () => ({
        x: (random() * 2 - 1) * 13,
        y: (random() * 2 - 1) * 6.5,
        z: -7 + random() * 11,
    }))

    const positions = new Float32Array(total * 3)
    const colorIndex = new Uint8Array(total)
    const scale = new Float32Array(total)
    const members = Array.from({ length: clusterCount }, () => [] as number[])

    for (let index = 0; index < total; index++) {
        const cluster = index % clusterCount
        const center = centers[cluster]
        const x = clamp(center.x + jitter(random, 4.4), -17, 17)
        const y = clamp(center.y + jitter(random, 2.4), -9.5, 9.5)
        const z = clamp(center.z + jitter(random, 2.8), -11, 6)
        positions[index * 3] = x
        positions[index * 3 + 1] = y
        positions[index * 3 + 2] = z
        colorIndex[index] = cluster % 3
        members[cluster].push(index)
        // 每个团簇的首个节点（索引即团簇编号）作为中枢，稍后放大并加一圈辉光。
        scale[index] = index < clusterCount ? 1.9 : .72 + random() * .5
    }

    const edges: number[] = []
    const seen = new Set<number>()
    function addEdge(a: number, b: number): void {
        if (a === b) return
        const low = Math.min(a, b)
        const high = Math.max(a, b)
        const key = low * total + high
        if (seen.has(key)) return
        seen.add(key)
        edges.push(low, high)
    }

    // 每个节点连向最近的 2 个邻居，形成局部网状结构。
    for (let index = 0; index < total; index++) {
        const nearest: { node: number; distance: number }[] = []
        for (let other = 0; other < total; other++) {
            if (other === index) continue
            const dx = positions[index * 3] - positions[other * 3]
            const dy = positions[index * 3 + 1] - positions[other * 3 + 1]
            const dz = positions[index * 3 + 2] - positions[other * 3 + 2]
            const distance = dx * dx + dy * dy + dz * dz
            if (distance > 132) continue
            nearest.push({ node: other, distance })
        }
        nearest.sort((a, b) => a.distance - b.distance)
        nearest.slice(0, 2).forEach(({ node }) => addEdge(index, node))
    }

    // 中枢之间跨团簇握手，补出几根贯穿全场的长光纤。
    members.forEach((group, cluster) => {
        const hub = group[0]
        const next = members[(cluster + 1) % clusterCount]
        if (next?.[0] !== undefined) addEdge(hub, next[0])
        const remote = members[(cluster + 2) % clusterCount]
        if (remote?.length) addEdge(hub, remote[Math.floor(random() * remote.length)])
    })

    return { positions, colorIndex, scale, edges: Uint32Array.from(edges) }
}
