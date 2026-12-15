import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createServer } from 'vite'
import { RAG_READING_PATH } from '../src/ragReadingPath.ts'

const articleSource = new URL('../docs/articles/人工智能/rag/', import.meta.url)
const filenames = RAG_READING_PATH.map(({ path }) => `${path.split('/').at(-1)}.md`)

test('hands-on RAG route links to the next article at each step', () => {
    for (let i = 0; i < filenames.length - 1; i++) {
        const text = readFileSync(new URL(filenames[i], articleSource), 'utf8')
        const nextLink = text.split('**实战路线 · 下一步：**')[1]
        assert.ok(nextLink?.includes(`](./${filenames[i + 1]})`))
    }
    assert.match(readFileSync(new URL(filenames.at(-1), articleSource), 'utf8'), /实战路线 · 最后一步/)
})

test('RAG continuation aggregates only matching page views in completed days', async t => {
    const server = await createServer({ configFile: false, server: { middlewareMode: true, watch: null } })
    t.after(() => server.close())
    const { onRequestGet } = await server.ssrLoadModule('/functions/api/stats.ts')
    const { dayKey } = await server.ssrLoadModule('/functions/api/_utils.ts')
    const sqlite = new DatabaseSync(':memory:')
    t.after(() => sqlite.close())
    sqlite.exec(readFileSync(new URL('../scripts/analytics-schema.sql', import.meta.url), 'utf8'))
    const database = {
        prepare(sql) {
            let params = []
            return {
                bind(...values) { params = values; return this },
                all: () => ({ results: sqlite.prepare(sql).all(...params) }),
            }
        },
        async batch(statements) { return statements.map(statement => statement.all()) },
    }
    const now = Date.now()
    const today = dayKey(now)
    const yesterday = dayKey(now - 86400_000)
    const older = dayKey(now - 8 * 86400_000)
    const [first, second, third] = RAG_READING_PATH.map(({ path }) => path)
    const insert = sqlite.prepare('INSERT INTO visits (created_at, day, page, referrer, is_bot) VALUES (?, ?, ?, ?, ?)')
    for (const [day, page, from, bot] of [
        [yesterday, encodeURI(first), '/articles/', 0],
        [yesterday, first, '/', 0],
        [yesterday, second, `/blog${encodeURI(first)}.html`, 0],
        [yesterday, encodeURI(second), 'https://www.google.com/', 0],
        [yesterday, third, encodeURI(second), 0],
        [yesterday, third, first, 0],
        [yesterday, third, second, 1],
        [today, second, first, 0],
        [older, first, '/', 0],
    ]) insert.run(now, day, page, from, bot)

    const result = await onRequestGet({ request: new Request('https://example.test/api/stats?days=7'), env: { ANALYTICS_DB: database } })
    const { ragReading, today: todayCounts, visits } = await result.json()
    assert.deepEqual(ragReading, {
        since: dayKey(now - 7 * 86400_000),
        steps: [
            { from: '最小实现', to: '检索与重排', sourcePv: 2, nextPv: 1 },
            { from: '检索与重排', to: '排障手册', sourcePv: 2, nextPv: 1 },
        ],
    })
    assert.equal(todayCounts.pv, 1)
    assert.equal(visits, null)
})
