import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BufferGeometry, Line, Sprite, Texture, Vector3 } from 'three'
import { createTimelineFlow } from './three/timelineFlow.ts'

/** 构建简短曲线，复用与页面相同的过渡逻辑。 */
function makeFlow() {
    const curve = new BufferGeometry().setFromPoints([
        new Vector3(0, 0, 0), new Vector3(1, -1, 0), new Vector3(0, -2, 0),
    ])
    const flow = createTimelineFlow(curve, new Texture(), 0)
    return { ...flow, curve, line: flow.object.children[0] as Line, tip: flow.object.children[1] as Sprite }
}

test('timeline light travels along the unmodified curve and fades at the year', () => {
    const { update, object, line, tip, curve } = makeFlow()
    const original = [...curve.getAttribute('position').array]
    update(0, 0, false)
    assert.equal(object.visible, false)
    update(1, .1, false)
    update(1, .5, false)
    assert.equal(object.visible, true)
    assert.ok(tip.position.distanceTo(new Vector3(1, -1, 0)) < 1e-9)
    assert.deepEqual([...line.geometry.getAttribute('position').array], original)
    assert.deepEqual([...curve.getAttribute('position').array], original)
    update(1, .95, false)
    assert.ok(tip.position.distanceTo(new Vector3(0, -2, 0)) < 1e-9)
    update(1, 1.2, false)
    assert.equal(object.visible, false)
})

test('rapid reverse transitions resume from the current light position; reduced motion hides it', () => {
    const { update, object, tip } = makeFlow()
    update(1, 0, false)
    update(1, .4, false)
    const turn = tip.position.clone()
    update(0, .4, false)
    assert.ok(tip.position.distanceTo(turn) < 1e-9)
    update(0, .55, false)
    assert.ok(tip.position.y > turn.y)
    update(1, 0, true)
    assert.equal(object.visible, false)
    update(1, .6, false)
    assert.equal(object.visible, false)
})
