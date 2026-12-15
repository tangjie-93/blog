import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { agents, filterSkills, rules, skillCategories, skillDistribution, skillInvocation, skills, skillSnapshot, toolboxStats } from './skillCatalog.ts'

const librarySource = readFileSync(new URL('./components/SkillLibrary.vue', import.meta.url), 'utf8')

test('the inventory keeps system skills but the public catalog only shows personal and plugin skills', () => {
    assert.equal(skillSnapshot.entries.filter(item => item.kind === 'system').length, 5)
    assert.equal(skills.length, 141)
    assert.equal(skills.filter(item => item.kind === 'personal').length, 50)
    assert.equal(skills.filter(item => item.kind === 'plugin').length, 91)
    assert.deepEqual(filterSkills(skills, '', '', 'system'), [])
    assert.deepEqual(filterSkills(skills, 'openai-docs'), [])
})

test('every discovered skill has one description and every public skill is complete', () => {
    const content = ['personal', 'cloud', 'plugins'].flatMap(name => JSON.parse(readFileSync(new URL(`./data/skills/${name}.json`, import.meta.url), 'utf8')))
    assert.equal(content.length, skillSnapshot.entries.length)
    assert.equal(new Set(content.map(item => item.id)).size, content.length)
    assert.deepEqual(new Set(content.map(item => item.id)), new Set(skillSnapshot.entries.map(item => item.id)))
    assert.equal(skills.filter(item => item.status === 'local-only').length, 1)
    for (const skill of skills) {
        for (const key of ['title', 'summary', 'inputs', 'output', 'prompt', 'requirements'] as const) {
            assert.ok(skill[key]?.trim().length > 5, `${skill.id}: missing ${key}`)
        }
        assert.ok(skillCategories.some(category => category.id === skill.category), skill.id)
        assert.ok(skill.scenarios.length >= 2, skill.id)
        assert.ok(skill.prompt.includes(skillInvocation(skill)), `${skill.id}: wrong invocation`)
        assert.match(skill.sourceHash, /^[a-f0-9]{64}$/)
    }
    assert.doesNotMatch(JSON.stringify(skills), /\/Users\/|\/home\/|sk-[a-zA-Z0-9]{20,}|AIza[a-zA-Z0-9_-]{30,}/)
})

test('overview stats and skill distribution stay consistent with the catalog', () => {
    assert.equal(agents.length, 0)
    assert.equal(rules.length, 0)
    assert.equal(toolboxStats.skills, skills.length)
    assert.equal(toolboxStats.categories, skillCategories.length)
    assert.equal(toolboxStats.agents, agents.length)
    assert.equal(toolboxStats.documents, 2)
    const distribution = skillDistribution()
    assert.equal(distribution.length, skillCategories.length)
    assert.equal(distribution.reduce((sum, category) => sum + category.count, 0), skills.length)
    assert.ok(distribution.every(category => category.count > 0))
})

test('library adapts card rows to available height and preserves room for connection cards', () => {
    assert.match(librarySource, /minCardHeight: \(\) => kind\.value === 'plugin' \|\| kind\.value === 'mcp' \? 230 : 196/)
    assert.match(librarySource, /maxRows: \(\) => kind\.value === 'plugin' \|\| kind\.value === 'mcp' \? 3 : 4/)
    assert.match(librarySource, /gridAutoRows: `minmax\(0, \$\{rowHeight\.value\}px\)`/)
    assert.match(librarySource, /maxColumns: 5/)
    // 矮屏不再压扁卡片，而是退回正常翻页与内部滚动。
    assert.match(librarySource, /minViewportHeight: 820/)
})

test('search combines words, category and source and keeps same-name skills distinct', () => {
    assert.equal(filterSkills(skills, '  PLAYWRIGHT ').some(item => item.id === 'personal:playwright'), true)
    assert.ok(filterSkills(skills, '财报').length > 0)
    assert.ok(filterSkills(skills, 'Vue', 'development', 'personal').every(item => item.source === 'personal' && item.category === 'development'))
    assert.ok(filterSkills(skills, 'Vue', 'development', 'personal').length > 0)
    assert.equal(filterSkills(skills, 'no-such-skill-9284').length, 0)
    assert.equal(filterSkills(skills, ' ').length, skills.length)
    assert.ok(filterSkills(skills, 'pdf').some(item => item.id === 'personal:pdf'))
    assert.ok(filterSkills(skills, 'pdf:pdf').some(item => item.id === 'pdf:pdf'))
    assert.ok(filterSkills(skills, 'vue impossible-9284').length === 0)
})
