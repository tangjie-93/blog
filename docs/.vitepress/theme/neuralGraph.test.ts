import assert from 'node:assert/strict'
import test from 'node:test'
import { createArticleGraph } from './articleGraph.ts'
import { createDeepSpaceField, createNeuralScene, neuralNoise, projectNeuron, projectSpaceStar, spaceNoise } from './neuralGraph.ts'
import type { BlogPost } from '../../../src/types/blog.ts'

function fixture(categories = 5, articles = 8): BlogPost[] {
    return Array.from({ length: categories }, (_, group) => Array.from({ length: articles }, (_, index) => ({
        url: `/articles/topic-${group}/${index}.html`, title: `主题 ${group} / 文章 ${index}`,
        tags: ['神经元'], date: '', type: '', note: '',
    }))).flat()
}

test('neural scene is deterministic and preserves every node, URL and real edge', () => {
    const graph = createArticleGraph(fixture(), {})
    const before = JSON.stringify(graph)
    const scene = createNeuralScene(graph)
    assert.deepEqual(scene, createNeuralScene(graph))
    assert.equal(JSON.stringify(graph), before)
    assert.deepEqual(scene.nodes.map(node => node.id), graph.nodes.map(node => node.id))
    assert.deepEqual(scene.nodes.map(node => node.url), graph.nodes.map(node => node.url))
    assert.deepEqual(scene.fibers.map(fiber => fiber.id), graph.edges.map(edge => edge.id))
    const nodes = new Map(scene.nodes.map(node => [node.id, node]))
    for (const [index, fiber] of scene.fibers.entries()) {
        assert.deepEqual(fiber.points[0], nodes.get(graph.edges[index].source.id)!.position)
        assert.deepEqual(fiber.points.at(-1), fiber.target.position)
        assert.equal(fiber.target.id, graph.edges[index].target.id)
        assert.equal(fiber.trunk, fiber.target.kind === 'category')
        assert.ok(fiber.points.length > 10)
        for (const point of fiber.points) assert.ok(Object.values(point).every(Number.isFinite))
    }
})

test('neuron layout has actual depth, bounded coordinates and both hemispheres', () => {
    const scene = createNeuralScene(createArticleGraph(fixture(25, 10), {}))
    assert.ok(scene.nodes.some(node => node.position.x < -250))
    assert.ok(scene.nodes.some(node => node.position.x > 250))
    assert.ok(scene.nodes.some(node => node.position.z < -100))
    assert.ok(scene.nodes.some(node => node.position.z > 100))
    assert.ok(scene.nodes.every(node => Object.values(node.position).every(value => Number.isFinite(value) && Math.abs(value) < 550)))
    assert.ok(scene.nodes.every(node => node.hue >= 172 && node.hue <= 212))
    assert.ok(scene.nodes.filter(node => node.kind === 'category').every(node => node.hue < 188))
    assert.ok(scene.nodes.filter(node => node.kind === 'article').every(node => node.hue >= 192))
})

test('empty and single-category filtered scenes remain finite and complete', () => {
    assert.deepEqual(createNeuralScene(createArticleGraph([], {})), { nodes: [], fibers: [] })
    for (const count of [1, 30]) {
        const graph = createArticleGraph(fixture(1, count), {}, '', 'topic-0')
        const scene = createNeuralScene(graph)
        assert.equal(scene.nodes.length, count + 2)
        assert.equal(scene.fibers.length, count + 1)
        assert.ok(scene.nodes.every(node => Object.values(node.position).every(Number.isFinite)))
    }
})

test('camera rotates depth into screen coordinates instead of rotating a flat picture', () => {
    const point = { x: 0, y: 0, z: 200 }
    const front = projectNeuron(point, 0, 0, 1)
    const rotated = projectNeuron(point, Math.PI / 2, 0, 1)
    assert.equal(front.x, 0)
    assert.ok(Math.abs(rotated.x - 200) < 1e-9)
    assert.ok(Math.abs(rotated.z) < 1e-9)
    const tilted = projectNeuron(point, 0, Math.PI / 2, 1)
    assert.ok(Math.abs(tilted.y + 200) < 1e-9)
})

test('perspective magnifies foreground nodes and zoom scales their shared projection', () => {
    const front = projectNeuron({ x: 100, y: 50, z: 200 }, 0, 0, 1)
    const back = projectNeuron({ x: 100, y: 50, z: -200 }, 0, 0, 1)
    assert.ok(front.x > back.x && front.y > back.y && front.depth > back.depth)
    const zoomed = projectNeuron({ x: 100, y: 50, z: 200 }, 0, 0, 2)
    assert.equal(zoomed.x, front.x * 2)
    assert.equal(zoomed.y, front.y * 2)
    assert.equal(zoomed.depth, front.depth)
})

test('noise is stable, finite and local to the node identifier', () => {
    for (const id of ['', 'Vue', '神经元', '/articles/%E4%B8%AD.html']) {
        assert.equal(neuralNoise(id), neuralNoise(id))
        assert.ok(neuralNoise(id) >= 0 && neuralNoise(id) < 1)
    }
    assert.notEqual(neuralNoise('Vue'), neuralNoise('React'))
})

test('deep-space stars are deterministic, layered and independent of the article graph', () => {
    const field = createDeepSpaceField()
    assert.deepEqual(field, createDeepSpaceField())
    assert.equal(field.length, 480)
    assert.deepEqual([0, 1, 2].map(layer => field.filter(star => star.layer === layer).length), [340, 110, 30])
    assert.ok(field.every(star => star.x >= 0 && star.x < 1 && star.y >= 0 && star.y < 1 && star.alpha > 0 && star.alpha < 1))
    const quadrants = [0, 0, 0, 0]
    field.forEach(star => quadrants[Number(star.x >= .5) + Number(star.y >= .5) * 2]++)
    assert.ok(quadrants.every(count => count > 90), 'stars must fill space instead of clustering along a diagonal')
    const mean = (key: 'x' | 'y') => field.reduce((sum, star) => sum + star[key], 0) / field.length
    const x = mean('x'), y = mean('y')
    const covariance = field.reduce((sum, star) => sum + (star.x - x) * (star.y - y), 0)
    const variance = (key: 'x' | 'y', m: number) => field.reduce((sum, star) => sum + (star[key] - m) ** 2, 0)
    assert.ok(Math.abs(covariance / Math.sqrt(variance('x', x) * variance('y', y))) < .15)
})

test('foreground stars have stronger parallax and stay inside desktop and mobile bounds', () => {
    const field = createDeepSpaceField()
    for (const [width, height] of [[1560, 810], [358, 540]]) {
        for (const yaw of [-100, 0, 100]) for (const star of field) {
            const point = projectSpaceStar(star, width, height, yaw, -.7)
            assert.ok(point.x >= 0 && point.x < width && point.y >= 0 && point.y < height)
        }
    }
    const middle = { ...field[0], x: .5, y: .5 }
    const far = projectSpaceStar({ ...middle, layer: 0 }, 1000, 800, .5, .5)
    const near = projectSpaceStar({ ...middle, layer: 2 }, 1000, 800, .5, .5)
    assert.ok(near.x - 500 > (far.x - 500) * 5)
    assert.ok(near.y - 400 > (far.y - 400) * 5)
    assert.equal(spaceNoise('cloud:0'), spaceNoise('cloud:0'))
    assert.notEqual(spaceNoise('cloud:0'), spaceNoise('cloud:1'))
})
