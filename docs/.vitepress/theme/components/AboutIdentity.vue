<template>
    <main class="about-page">
        <header class="about-page__head">
            <div>
                <p class="about-page__kicker">IDENTITY / PROFILE</p>
                <h1>{{ tr('关于') }}<span aria-hidden="true">{{ tr('身份卡') }}</span></h1>
                <p class="about-page__summary">{{ isEn ? `${articleCount} notes · ${tagCount} tags · archiving since ${startYear}` : `${articleCount} 篇笔记 · ${tagCount} 个标签 · ${startYear} 年起持续归档` }}</p>
            </div>
            <p class="about-page__meta" aria-hidden="true">ID · TJ-2016-FE<br />STATIC · {{ tr('无接口请求') }}</p>
        </header>

        <div class="about-grid">
            <article ref="card" class="id-card" aria-labelledby="identity-name" @pointermove="tilt" @pointerleave="resetTilt">
                <span class="id-card__glow" aria-hidden="true" />
                <header class="id-card__head">
                    <span class="id-card__avatar" aria-hidden="true"><i /><i /><b>TJ</b></span>
                    <div class="id-card__identity">
                        <h2 id="identity-name">tangjie</h2>
                        <p>{{ tr('前端 · AI 工程') }}</p>
                        <small>FRONTEND / AI ENGINEERING · SINCE 2016</small>
                    </div>
                    <p class="id-card__state"><em aria-hidden="true" />ACTIVE</p>
                </header>

                <section class="id-card__skills" :aria-label="tr('技能维度')">
                    <p class="id-card__label">SKILL MATRIX <span>{{ tr('悬停查看技术栈') }}</span></p>
                    <ul>
                        <li v-for="(skill, index) in skills" :key="skill.name" tabindex="0" :style="{ '--index': index }" :aria-label="isEn ? `${skill.name}, proficiency ${skill.level}%, ${skill.tech}` : `${skill.name}，掌握度 ${skill.level}%，${skill.tech}`">
                            <span class="about-skill__row"><span class="about-skill__name">{{ skill.name }}</span><span class="about-skill__level">{{ skill.level }}%</span></span>
                            <span class="about-skill__track"><i :style="{ transform: `scaleX(${skill.level / 100})` }" /></span>
                            <span class="about-skill__tech">{{ skill.tech }}</span>
                        </li>
                    </ul>
                </section>

                <section class="id-card__focus" :aria-label="tr('当前研究方向')">
                    <p class="id-card__status"><em aria-hidden="true" />{{ tr('正在研究中 · RAG 检索与 Agent 编排') }}</p>
                    <div class="id-card__chips"><span v-for="chip in chips" :key="chip">{{ chip }}</span></div>
                </section>

                <footer class="id-card__foot">
                    <span>PROFILE / 01</span>
                    <span class="id-card__barcode" aria-hidden="true"><i v-for="(width, index) in barcode" :key="index" :style="{ width: `${width}px` }" /></span>
                    <span>{{ tr('构建期注入') }}</span>
                </footer>
            </article>

            <aside class="about-side">
                <section class="about-panel">
                    <h2>{{ tr('个人基本信息') }}</h2>
                    <p v-if="isEn">I am not classically trained, but I have always been passionate about frontend. I prefer reading to understand the principles first, then validating them in real projects, turning scattered knowledge into reusable experience. I also write articles and study notes on Juejin to share what I learn.</p>
                    <p v-else>非科班出身，但对前端始终抱有热情。习惯先读书理解原理，再在项目中动手验证，把零散的知识沉淀成可复用的经验。也会在<span class="about-panel__mark">掘金</span>上写文章、记学习笔记，分享实践中的思考。</p>
                    <p class="about-panel__note">{{ tr('把零散的学习沉淀成可检索的笔记，是这个站点存在的理由。') }}</p>
                </section>

                <section class="about-panel">
                    <h2>{{ tr('站点数据') }}</h2>
                    <dl class="about-stats">
                        <div><dt>{{ tr('笔记') }}</dt><dd>{{ articleCount }}</dd><span v-if="!isEn">篇</span></div>
                        <div><dt>{{ tr('标签') }}</dt><dd>{{ tagCount }}</dd><span v-if="!isEn">个</span></div>
                        <div><dt>{{ tr('起始') }}</dt><dd>{{ startYear }}</dd><span v-if="!isEn">年</span></div>
                        <div><dt>{{ tr('最近') }}</dt><dd>{{ latestYear }}</dd><span v-if="!isEn">年</span></div>
                    </dl>
                    <p class="about-panel__foot">{{ tr('数据来自文章归档，构建期静态注入。') }}<a class="about-panel__link" :href="withBase('/stats/')">{{ tr('查看访问统计') }} →</a></p>
                </section>
            </aside>
        </div>
    </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, useTemplateRef } from 'vue'
import { withBase } from 'vitepress'
import { data as posts } from '../../posts.data'
import { createTagCatalog } from '../tags'
import { uniqueArticles } from '../blog'
import { createTimeline } from '../timeline'
import { useI18n } from '../i18n'

const { isEn, tr } = useI18n()

const articleCount = uniqueArticles(posts).length
const tagCount = createTagCatalog(posts).entries.length
const years = createTimeline(posts)
const startYear = years[years.length - 1]?.year ?? ''
const latestYear = years[0]?.year ?? ''

/** 技能维度是自我评估，只用于呈现结构，不参与排序或筛选。 */
const skills = computed(() => [
    { name: 'JavaScript', level: 92, tech: 'ES2015+ · 异步模型 · 手写实现' },
    { name: 'Vue / 组件化', level: 88, tech: 'Vue 3 · VitePress · 设计系统' },
    { name: 'WebGL / 可视化', level: 78, tech: 'Three.js · 着色器 · 星图布局' },
    { name: 'AI 应用', level: 72, tech: 'RAG 检索 · Agent 编排 · 提示工程' },
    { name: '工程化', level: 68, tech: 'Vite · Node · 构建与部署' },
].map(skill => ({ ...skill, name: tr(skill.name), tech: tr(skill.tech) })))
const chips = computed(() => ['RAG 检索', 'Agent 编排', '前端可视化', '组件设计'].map(tr))
const barcode = [2, 1, 3, 1, 1, 4, 1, 2, 1, 3, 2, 1, 1, 3]

const card = useTemplateRef<HTMLElement>('card')
let reduceMotion = false

/** 卡片跟随指针轻微倾斜；触屏与减少动效时保持静止。 */
function tilt(event: PointerEvent): void {
    if (reduceMotion || event.pointerType !== 'mouse' || !card.value) return
    const rect = card.value.getBoundingClientRect()
    const x = (event.clientX - rect.left) / rect.width - .5
    const y = (event.clientY - rect.top) / rect.height - .5
    card.value.style.setProperty('--tilt-y', `${(x * 5).toFixed(2)}deg`)
    card.value.style.setProperty('--tilt-x', `${(-y * 4).toFixed(2)}deg`)
}
function resetTilt(): void {
    card.value?.style.setProperty('--tilt-y', '0deg')
    card.value?.style.setProperty('--tilt-x', '0deg')
}

let media: MediaQueryList | undefined
const onMotionChange = () => { reduceMotion = media?.matches ?? false }
onMounted(() => {
    media = window.matchMedia('(prefers-reduced-motion: reduce)')
    onMotionChange()
    media.addEventListener('change', onMotionChange)
})
onBeforeUnmount(() => media?.removeEventListener('change', onMotionChange))
</script>

<style scoped>
.about-page {
    position: relative;
    width: 100%;
    max-width: var(--blog-page-max-width);
    margin-inline: auto;
    padding: 24px var(--blog-page-gutter) 56px;
    overflow-x: clip;
}
.about-page::before {
    content: '';
    position: absolute;
    inset: 0 0 auto;
    height: 320px;
    background: radial-gradient(ellipse 60% 100% at 18% 0%, color-mix(in srgb, var(--vp-c-brand-1) 12%, transparent), transparent 70%);
    pointer-events: none;
}
.about-page__head {
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 28px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--blog-border);
}
.about-page__kicker { margin: 0 0 6px; color: var(--vp-c-text-2); font: 10px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; }
.about-page__head h1 { display: flex; align-items: baseline; gap: 12px; margin: 0; font-size: clamp(26px, 2.4vw, 36px); font-weight: 650; letter-spacing: -.6px; }
.about-page__head h1 span { padding: 1px 8px; border: 1px solid var(--blog-border); border-radius: 4px; color: var(--vp-c-brand-1); font: 12px/1.8 var(--vp-font-family-mono); letter-spacing: 2px; }
.about-page__summary { margin: 8px 0 0; color: var(--vp-c-text-2); font-size: 13px; }
.about-page__meta { margin: 0; color: var(--vp-c-text-3); font: 10px/1.7 var(--vp-font-family-mono); letter-spacing: 1.4px; text-align: right; }

.about-grid { position: relative; display: grid; grid-template-columns: minmax(0, 1.32fr) minmax(300px, .68fr); gap: 18px; margin-top: 22px; align-items: start; }

.id-card {
    --tilt-x: 0deg;
    --tilt-y: 0deg;
    position: relative;
    padding: 22px;
    border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 26%, var(--blog-border));
    border-radius: 16px;
    background: linear-gradient(150deg, color-mix(in srgb, var(--vp-c-brand-1) 11%, var(--blog-panel)), var(--blog-panel) 46%, color-mix(in srgb, var(--vp-c-bg-soft) 65%, var(--blog-panel)));
    box-shadow: 0 26px 60px -34px rgba(0, 0, 0, .85), inset 0 1px 0 rgba(255, 255, 255, .06);
    transform: perspective(1000px) rotateX(var(--tilt-x)) rotateY(var(--tilt-y));
    transition: transform .2s ease, box-shadow .3s;
    overflow: hidden;
}
.id-card::before {
    content: '';
    position: absolute;
    inset: 0;
    background-image: linear-gradient(var(--blog-border) 1px, transparent 1px), linear-gradient(90deg, var(--blog-border) 1px, transparent 1px);
    background-size: 38px 38px;
    opacity: .18;
    mask-image: radial-gradient(ellipse at 16% 0%, #000, transparent 72%);
    pointer-events: none;
}
.id-card::after {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 1px;
    background: linear-gradient(90deg, transparent, var(--vp-c-brand-1), transparent);
    opacity: .8;
    pointer-events: none;
}
.id-card__glow {
    position: absolute;
    top: -90px;
    right: -60px;
    width: 260px;
    height: 260px;
    border-radius: 50%;
    background: radial-gradient(circle, color-mix(in srgb, var(--vp-c-brand-1) 22%, transparent), transparent 68%);
    pointer-events: none;
}
.id-card__head { position: relative; display: flex; align-items: center; gap: 16px; }
.id-card__avatar { position: relative; display: grid; place-items: center; flex: none; width: 62px; height: 62px; }
.id-card__avatar b {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 50px;
    height: 50px;
    border-radius: 50%;
    background: radial-gradient(circle at 36% 30%, #f0fffb, color-mix(in srgb, var(--vp-c-brand-1) 45%, transparent) 58%, transparent 78%), var(--vp-c-bg);
    color: #04332d;
    font: 600 13px/1 var(--vp-font-family-mono);
    letter-spacing: 1px;
    box-shadow: 0 0 24px color-mix(in srgb, var(--vp-c-brand-1) 35%, transparent);
}
.id-card__avatar i { position: absolute; inset: 1px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 40%, transparent); border-radius: 50%; }
.id-card__avatar i:first-child { border-right-color: transparent; border-left-color: transparent; animation: about-spin 16s linear infinite; }
.id-card__avatar i:nth-child(2) { inset: -5px; border-style: dashed; opacity: .45; animation: about-spin 40s linear infinite reverse; }
.id-card__identity { min-width: 0; }
.id-card__identity h2 { margin: 0; font-size: 20px; font-weight: 650; letter-spacing: .4px; }
.id-card__identity p { margin: 2px 0 0; color: var(--vp-c-text-1); font-size: 13px; }
.id-card__identity small { color: var(--vp-c-text-2); font: 9px/1.6 var(--vp-font-family-mono); letter-spacing: 1.4px; }
.id-card__state { display: flex; align-items: center; gap: 6px; margin: 0 0 0 auto; color: var(--vp-c-brand-1); font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 1.6px; }
.id-card__state em, .id-card__status em { width: 5px; height: 5px; border-radius: 50%; background: var(--vp-c-brand-1); box-shadow: 0 0 10px var(--vp-c-brand-1); animation: about-pulse 2.4s ease-in-out infinite; }

.id-card__skills { position: relative; margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--blog-border); }
.id-card__label { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; margin: 0 0 12px; color: var(--vp-c-text-2); font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 1.6px; }
.id-card__label span { color: var(--vp-c-text-3); letter-spacing: .4px; }
.id-card__skills ul { display: grid; gap: 12px; margin: 0; padding: 0; list-style: none; }
.id-card__skills li { position: relative; padding-bottom: 0; cursor: default; }
.about-skill__row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.about-skill__name { color: var(--vp-c-text-1); font-size: 12.5px; }
.about-skill__level { color: var(--vp-c-text-2); font: 10px/1.5 var(--vp-font-family-mono); font-variant-numeric: tabular-nums; }
.about-skill__track { position: relative; display: block; height: 4px; margin-top: 6px; overflow: hidden; border-radius: 2px; background: color-mix(in srgb, var(--blog-border) 80%, transparent); }
.about-skill__track i {
    position: absolute;
    inset: 0;
    border-radius: 2px;
    background: linear-gradient(90deg, var(--vp-c-brand-1), color-mix(in srgb, var(--vp-c-brand-1) 35%, #6ea8ff));
    transform-origin: left center;
    box-shadow: 0 0 12px color-mix(in srgb, var(--vp-c-brand-1) 40%, transparent);
    animation: about-bar .9s cubic-bezier(.2, .7, .2, 1) both;
    animation-delay: calc(var(--index) * 70ms);
}
.about-skill__tech {
    position: absolute;
    right: 0;
    bottom: calc(100% + 5px);
    z-index: 2;
    padding: 3px 8px;
    border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 32%, var(--blog-border));
    border-radius: 5px;
    background: var(--vp-c-bg);
    color: var(--vp-c-text-2);
    font: 10px/1.6 var(--vp-font-family-mono);
    white-space: nowrap;
    opacity: 0;
    transform: translateY(4px);
    transition: opacity .16s, transform .16s;
    pointer-events: none;
}
.id-card__skills li:hover .about-skill__tech,
.id-card__skills li:focus-visible .about-skill__tech { opacity: 1; transform: none; }
.id-card__skills li:focus-visible { outline: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 55%, transparent); outline-offset: 4px; border-radius: 4px; }

.id-card__focus { position: relative; margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--blog-border); }
.id-card__status { display: flex; align-items: center; gap: 8px; margin: 0; color: var(--vp-c-text-1); font-size: 12.5px; }
.id-card__chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.id-card__chips span { padding: 2px 9px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 26%, var(--blog-border)); border-radius: 999px; background: color-mix(in srgb, var(--vp-c-brand-1) 6%, var(--blog-panel)); color: var(--vp-c-text-2); font-size: 11px; line-height: 1.7; }

.id-card__foot { position: relative; display: flex; align-items: center; gap: 12px; margin-top: 20px; padding-top: 12px; border-top: 1px dashed color-mix(in srgb, var(--blog-border) 80%, transparent); color: var(--vp-c-text-3); font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 1.4px; }
.id-card__foot > span:last-child { margin-left: auto; }
.id-card__barcode { display: flex; align-items: center; gap: 2px; height: 14px; opacity: .7; }
.id-card__barcode i { height: 100%; background: var(--vp-c-text-3); }

.about-side { display: grid; gap: 14px; }
.about-panel { padding: 18px 20px; border: 1px solid var(--blog-border); border-radius: 12px; background: var(--blog-panel); }
.about-panel h2 { margin: 0 0 10px; font-size: 13px; font-weight: 600; }
.about-panel p { margin: 0; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.85; }
.about-panel__mark { padding: 1px 5px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 30%, var(--blog-border)); border-radius: 4px; background: color-mix(in srgb, var(--vp-c-brand-1) 8%, transparent); color: var(--vp-c-brand-1); }
.about-panel__note { margin-top: 12px !important; padding-top: 10px; border-top: 1px dashed var(--blog-border); color: var(--vp-c-text-3) !important; font-size: 12px !important; }
.about-stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
.about-stats div { padding: 10px 12px; border: 1px solid var(--blog-border); border-radius: 8px; background: color-mix(in srgb, var(--vp-c-bg) 40%, var(--blog-panel)); }
.about-stats dt { color: var(--vp-c-text-2); font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 1.2px; }
.about-stats dd { display: inline; margin: 0; color: var(--vp-c-text-1); font: 700 24px/1.2 var(--vp-font-family-mono); letter-spacing: -.5px; font-variant-numeric: tabular-nums; }
.about-stats span { margin-left: 4px; color: var(--vp-c-text-3); font-size: 10px; }
.about-panel__foot { margin-top: 12px !important; color: var(--vp-c-text-3) !important; font-size: 11px !important; }
.about-panel__link { display: inline-block; margin-left: 8px; color: var(--vp-c-brand-1); font-size: 11px; text-decoration: none; }
.about-panel__link:hover { text-decoration: underline; }

@keyframes about-spin { to { transform: rotate(360deg); } }
@keyframes about-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
@keyframes about-bar { from { transform: scaleX(0); } }

@media (max-width: 1023px) {
    .about-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 767px) {
    .about-page { padding-top: 18px; }
    .about-page__meta { display: none; }
    .id-card { padding: 16px; }
    .id-card__head { flex-wrap: wrap; }
    .id-card__state { display: none; }
    /* 触屏没有悬停，技术栈直接展开在进度条下方。 */
    .about-skill__tech { position: static; display: block; margin-top: 5px; padding: 0; border: 0; background: none; opacity: 1; transform: none; color: var(--vp-c-text-3); white-space: normal; }
}
@media (prefers-reduced-motion: reduce) {
    .id-card { transition: none; }
    .id-card__avatar i:first-child,
    .id-card__avatar i:nth-child(2) { animation: none; }
    .id-card__state em, .id-card__status em { animation: none; }
    .about-skill__track i { animation: none; }
    .about-skill__tech { transition: none; }
}
</style>
