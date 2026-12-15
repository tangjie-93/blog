import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true } })
const { onRequestGet: getStats } = await server.ssrLoadModule('/functions/api/stats.ts')
const { onRequestGet: followLink } = await server.ssrLoadModule('/functions/go/[slug].ts')
const schema = readFileSync(new URL('../scripts/analytics-schema.sql', import.meta.url), 'utf8')

try {
    test('calculator visits, completed estimates and platform clicks remain separate', async () => {
        const sqlite = new DatabaseSync(':memory:')
        sqlite.exec(schema)
        const database = {
            prepare(sql) {
                let values = []
                return {
                    bind(...bound) { values = bound; return this },
                    async all() { return { results: sqlite.prepare(sql).all(...values) } },
                    async run() { sqlite.prepare(sql).run(...values) },
                }
            },
            batch(statements) { return Promise.all(statements.map(statement => statement.all())) },
        }
        const day = new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10)
        const insert = sqlite.prepare(`INSERT INTO visits (created_at, day, page, visitor, is_bot) VALUES (?, ?, ?, ?, ?)`)
        try {
            insert.run(Date.now(), day, '/tools/deploy-cost/', 'visitor-a', 0)
            insert.run(Date.now(), day, '/tools/deploy-cost', 'visitor-a', 0)
            insert.run(Date.now(), day, '/events/deploy-cost-completed', 'visitor-a', 0)
            insert.run(Date.now(), day, '/events/deploy-cost-completed', 'visitor-b', 1)
            const href = 'https://example.test/go/deploy-cost-railway'
            const response = await followLink({ request: new Request(href, { headers: { 'user-agent': 'Mozilla/5.0' } }), env: { ANALYTICS_DB: database }, params: { slug: 'deploy-cost-railway' } })
            assert.equal(response.status, 302)
            assert.equal(new URL(response.headers.get('location')).hostname, 'railway.com')
            assert.ok(new URL(response.headers.get('location')).searchParams.has('referralCode'))
            const ordinary = await followLink({ request: new Request('https://example.test/go/deploy-cost-digitalocean'), env: {}, params: { slug: 'deploy-cost-digitalocean' } })
            assert.equal(ordinary.headers.get('location'), 'https://www.digitalocean.com/pricing/droplets')
            const stats = await getStats({ request: new Request('https://example.test/api/stats'), env: { ANALYTICS_DB: database } }).then(reply => reply.json())
            assert.deepEqual(stats.deployCost, { visits: { pv: 2, uv: 1 }, calculations: 1 })
            assert.deepEqual(stats.total, { pv: 2, uv: 1 })
            assert.deepEqual(stats.affiliate, [{ slug: 'deploy-cost-railway', clicks: 1 }])
            assert.equal(stats.pages.length, 2)
        } finally {
            sqlite.close()
        }
    })
} finally {
    // The test body runs asynchronously; use the test runner teardown instead of closing SSR mid-test.
    test.after(() => server.close())
}
