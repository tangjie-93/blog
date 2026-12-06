import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { parse, compileScript } from 'vue/compiler-sfc'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ts from 'typescript'
import { createArticleGraph } from '../docs/.vitepress/theme/articleGraph.ts'

const source = readFileSync(new URL('../docs/.vitepress/theme/components/NeuralNetwork.vue', import.meta.url), 'utf8')
const { descriptor } = parse(source)
const compiled = compileScript(descriptor, { id: 'test-neural-controls', inlineTemplate: true })
const code = ts.transpileModule(compiled.content, {
  compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext },
}).outputText
  .replace(/from ["']vue["']/g, `from ${JSON.stringify(import.meta.resolve('vue'))}`)
  .replace(/import \{ withBase \} from ['"]vitepress['"];?/, 'const withBase = url => url;')
  .replace(/from ['"]\.\.\/neuralGraph['"]/g, `from ${JSON.stringify(new URL('../docs/.vitepress/theme/neuralGraph.ts', import.meta.url).href)}`)
const NeuralNetwork = (await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)).default
const graph = createArticleGraph([{ url: '/articles/vue/intro.html', title: 'Vue 入门', tags: [], date: '', type: '', note: '' }], {})
const render = () => renderToString(createSSRApp(NeuralNetwork, { graph, zoom: 1, hovered: '', motionPaused: false, showLabels: false }))

test('article neurons keep native navigation but never start a native link drag', async () => {
  const html = await render()
  assert.match(html, /<a[^>]*draggable="false"[^>]*href="\/articles\/vue\/intro.html"/)
  assert.match(source, /@dragstart\.prevent/)
  assert.match(source, /user-select: none/)
})

test('manual camera controls are visible, keyboard-accessible and default to manual orbit', async () => {
  const html = await render()
  for (const label of ['向左旋转', '向上旋转', '向下旋转', '向右旋转']) {
    assert.ok(html.includes(`aria-label="${label}"`))
  }
  assert.match(html, /tabindex="0"[^>]*aria-label="三维神经元知识网络/)
  assert.match(html, /aria-pressed="false"[^>]*>.*?自动旋转/s)
  assert.match(html, /手动旋转/)
  assert.match(source, /@keydown\.self="onKeydown"/)
  assert.match(source, /autoRotate\.value && !drag && !props\.hovered/)
})

test('deep-space scenery stays decorative, cached and outside keyboard navigation', async () => {
  const html = await render()
  assert.match(html, /<canvas[^>]*aria-hidden="true"/)
  assert.match(html, /DEEP SPACE/)
  assert.equal((html.match(/<a\b/g) || []).length, graph.articles.length)
  assert.match(source, /function resize\([\s\S]*?createNebula\(\)/)
  const drawBody = source.slice(source.indexOf('function draw(timestamp'), source.indexOf('function startDrag'))
  assert.doesNotMatch(drawBody, /createNebula\(|createImageData\(|putImageData\(/)
  assert.doesNotMatch(source, /reference plane|step \* 140/)
  assert.match(source, /const flicker = reducedMotion \? 1/)
})

test('node labels and counts stay bright white without depth fading', () => {
  for (const selector of ['.neural-network__label', '.neural-network__label small', '.neural-network__label.is-root', '.neural-network__label.is-root small']) {
    const rule = descriptor.styles[0].content.split('\n').find(line => line.startsWith(`${selector} {`))
    assert.ok(rule?.includes('color: #fff;'), `${selector} should use bright white`)
  }
  assert.match(source, /element\.style\.opacity = related\(node\) \? '1' : '\.12'/)
})

test('category nodes retain bright cores and wider halos without brightening background stars', () => {
  assert.match(source, /isRoot \? 9 : isCategory \? 4\.4 : 1\.5/)
  assert.match(source, /isRoot \? 18 : isCategory \? 14 : 8/)
  assert.match(source, /Math\.max\(isCategory \? \.9 : \.2, Math\.min\(1,/)
  assert.match(source, /Math\.max\(isCategory \? 2 : \.65, radius \* \(isCategory \? \.65 : \.48\)\)/)
  assert.match(source, /related\(node\) \?[^\n]+: \.07/)
})

test('camera control buttons do not bubble into the scene drag or node click handlers', () => {
  assert.match(source, /aria-label="手动旋转控制" @pointerdown\.stop="suppressClick = false" @click\.stop @dblclick\.stop/)
  assert.match(source, /function rotate\([\s\S]*?autoRotate\.value = false/)
  assert.match(source, /function startDrag\([\s\S]*?autoRotate\.value = false/)
})
