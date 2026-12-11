import assert from 'node:assert/strict'
import test from 'node:test'
import { createNeuralTopology } from './three/neuralTopology.ts'

test('neural topology is deterministic for the same seed', () => {
    const a = createNeuralTopology(140, 7)
    const b = createNeuralTopology(140, 7)
    assert.deepEqual(a.positions, b.positions)
    assert.deepEqual(a.edges, b.edges)
    assert.deepEqual(a.colorIndex, b.colorIndex)
})

test('neural topology keeps nodes in bounds with valid unique edges', () => {
    const count = 132
    const { positions, colorIndex, scale, edges } = createNeuralTopology(count)
    assert.equal(positions.length, count * 3)
    assert.equal(colorIndex.length, count)
    assert.equal(scale.length, count)
    for (let index = 0; index < count; index++) {
        assert.ok(Math.abs(positions[index * 3]) <= 17)
        assert.ok(Math.abs(positions[index * 3 + 1]) <= 9.5)
        assert.ok(positions[index * 3 + 2] >= -11 && positions[index * 3 + 2] <= 6)
        assert.ok(colorIndex[index] <= 2)
    }

    assert.equal(edges.length % 2, 0)
    assert.ok(edges.length / 2 > count, '每个节点至少参与一条连线')
    const seen = new Set<number>()
    for (let index = 0; index < edges.length; index += 2) {
        const a = edges[index]
        const b = edges[index + 1]
        assert.ok(a < count && b < count)
        assert.notEqual(a, b)
        const key = `${Math.min(a, b)}:${Math.max(a, b)}`
        assert.ok(!seen.has(key), `重复连线 ${key}`)
        seen.add(key)
    }
})

test('neural topology scales only cluster hubs as glow nodes', () => {
    const count = 132
    const { scale } = createNeuralTopology(count)
    const hubs = Array.from(scale).filter(value => value > 1.6)
    assert.equal(hubs.length, Math.max(4, Math.round(count / 22)))
})
