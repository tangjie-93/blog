import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const source = readFileSync(new URL('../docs/.vitepress/theme/components/ArticleLibrary.vue', import.meta.url), 'utf8')

test('article library avoids a duplicate heading strip while retaining accessible category context', () => {
  assert.ok(!source.includes('library-heading'))
  assert.ok(!source.includes('图谱浏览'))
  assert.ok(!source.includes('topicHome'))
  assert.match(source, /:aria-label="`\$\{title\} · \$\{tr\('文章浏览'\)\}`"/)
  assert.match(source, /:aria-label="tr\('选择文章大类'\)"/)
  for (const group of ['languages', 'engineering', 'ai', 'backend', 'graphics', 'source', 'indie']) {
    assert.match(source, new RegExp(`\\b${group}: '`), `${group} needs a distinct icon`)
  }
  assert.match(source, /:d="groupIcons\[group.id\]"/)
  assert.match(source, /class="library-group-icon"[^>]+aria-hidden="true"/)
  assert.match(source, /:aria-label="tr\('选择具体专题'\)"/)
  assert.match(source, /<BlogList fit-screen :group="selectedGroup" :category="selectedCategory"/)
})

test('nebula uses an unfiltered year axis and scoped bar counts', () => {
  const nebula = readFileSync(new URL('../docs/.vitepress/theme/components/ArticleNebula.vue', import.meta.url), 'utf8')
  assert.match(nebula, /const yearAxis = computed\(\(\) => postYearCounts\(props\.posts\)/)
  assert.match(nebula, /const years = computed\(\(\) => \{\s+const axis = yearAxis\.value/)
  assert.match(nebula, /postYearCounts\(scoped\.value\)/)
  assert.match(nebula, /:disabled="!item\.count && item\.value !== year"/)
  assert.match(source, /:year="selectedYear"\s+@select="selectGroup"\s+@year="selectYear"/)
})

test('split topic controls keep their frame and homepage segment stationary', () => {
  assert.doesNotMatch(source, /translate:/)
  assert.match(source, /&:hover \{ background: var\(--vp-c-brand-soft\); \}/)
})

test('each topic offers an independent homepage link using real configured navigation', () => {
  assert.match(source, /function categoryHome\(category: string\): string/)
  assert.match(source, /theme\.value\.sidebar/)
  assert.match(source, /class="library-topic__home" :href="withBase\(categoryHome\(category\)\)"/)
  assert.match(source, /:aria-label="`\$\{tr\(categoryLabels\[category\] \|\| category\)\} \$\{tr\('专题首页'\)\}`"/)
  assert.match(source, /@click="select\(selectedGroup, category\)"/)
})
