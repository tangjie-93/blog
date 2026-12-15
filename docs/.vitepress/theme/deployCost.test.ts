import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_DEPLOY_COST, estimateDeployCost, USD } from './deployCost.ts'

/** 按账单显示精度比较三种方案，防止分项浮点误差改变用户可见结果。 */
function totals(input = DEFAULT_DEPLOY_COST): string[] | undefined {
    return estimateDeployCost(input)?.map(result => USD.format(result.total))
}

test('default estimates agree with the published worked example', () => {
    assert.deepEqual(totals(), ['$12.00', '$6.00', '$21.15'])
})

test('idle compute does not remove persistent storage, traffic or always-allocated Droplet billing', () => {
    const input = { ...DEFAULT_DEPLOY_COST, hours: 0, egress: 100 }
    assert.deepEqual(totals(input), ['$5.75', '$6.00', '$21.15'])
    assert.deepEqual(totals({ ...input, egress: 0 }), ['$5.00', '$6.00', '$21.15'])
})

test('converts GB to GiB before assessing transfer and applies the database storage increments', () => {
    assert.deepEqual(totals({ ...DEFAULT_DEPLOY_COST, egress: 1200, disk: 11 })?.slice(1), ['$7.18', '$24.48'])
    assert.deepEqual(totals({ ...DEFAULT_DEPLOY_COST, droplet: '2gb' })?.slice(1), ['$12.00', '$27.15'])
})

test('warns instead of displaying estimates for mismatched capacity', () => {
    const estimates = estimateDeployCost({ ...DEFAULT_DEPLOY_COST, disk: 35 })!
    assert.match(estimates[0].unavailable ?? '', /5 GB/)
    assert.match(estimates[1].unavailable ?? '', /系统盘/)
    assert.match(estimates[2].unavailable ?? '', /30 GiB/)
    assert.ok(estimateDeployCost({ ...DEFAULT_DEPLOY_COST, ram: 1.1 })![1].unavailable)
    assert.equal(estimateDeployCost({ ...DEFAULT_DEPLOY_COST, ram: 1.1, droplet: '2gb' })![1].unavailable, undefined)
})

test('rejects empty, nonfinite, negative, fractional hours and out-of-range values', () => {
    for (const input of [{ disk: '' }, { egress: Number.NaN }, { ram: -1 }, { cpu: 0.009 }, { hours: 0.5 }, { hours: 745 }]) {
        assert.equal(estimateDeployCost({ ...DEFAULT_DEPLOY_COST, ...input } as typeof DEFAULT_DEPLOY_COST), null)
    }
})
