import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const component = name => readFileSync(new URL(`../docs/.vitepress/theme/components/${name}.vue`, import.meta.url), 'utf8')
const handbook = component('ToolboxHandbook')
const card = component('SkillCard')
const dialog = component('SkillScenarios')
const scenarios = component('ToolboxScenarios')

test('toolbox uses the full content width without the redundant section sidebar', () => {
    assert.doesNotMatch(handbook, /toolbox-handbook__sidebar|工具箱导航|204px/)
    assert.match(handbook, /grid-template-columns: minmax\(0, 1fr\)/)
    assert.match(handbook, /<SkillLibrary\b/)
})

test('skill scenarios open an accessible lazy dialog rather than navigating away', () => {
    assert.match(card, /<SkillScenarios :skill="skill" \/>/)
    assert.doesNotMatch(card, /#\/scenarios/)
    assert.match(dialog, /aria-haspopup="dialog"/)
    assert.match(dialog, /<ElDialog v-if="dialogCreated" v-model="dialogVisible"/)
    assert.match(dialog, /append-to-body destroy-on-close/)
    assert.match(dialog, /@closed="dialogCreated = false"/)
    assert.match(dialog, /<ToolboxScenarios :initial-skill="skill.id" entry-hash="" detail-only \/>/)
    assert.doesNotMatch(dialog, /window\.history|location\.hash/)
})

test('scenario and document actions use matching outlined buttons so both look clickable', () => {
    for (const source of [dialog, component('SkillDocument')]) {
        assert.match(source, /<ElButton plain type="primary" native-type="button" aria-haspopup="dialog"/)
    }
})

test('card action hover and active backgrounds stay subtle instead of using a bright primary fill', () => {
    assert.match(card, /\.skill-card__action :deep\(\.el-button--primary\.is-plain\)/)
    assert.match(card, /--el-button-hover-bg-color: var\(--blog-hover-bg\)/)
    assert.match(card, /--el-button-hover-text-color: var\(--vp-c-brand-1\)/)
    assert.match(card, /--el-button-active-bg-color: var\(--blog-selected-bg\)/)
})

test('dialog detail mode hides browsing controls and cannot overwrite library history', () => {
    assert.match(scenarios, /v-if="!detailOnly" class="toolbox-scenarios__browse"/)
    assert.match(scenarios, /v-if="!detailOnly && matches.length" class="toolbox-scenarios__grid"/)
    assert.match(scenarios, /v-if="!detailOnly && matches.length" class="toolbox-scenarios__pager"/)
    assert.match(scenarios, /if \(!props.detailOnly\) \{\s+useToolboxHistory/)
    assert.match(scenarios, /\.toolbox-scenarios\.toolbox-scenarios--detail-only\s*\{\s*height: auto;\s*min-height: 0;/)
})
