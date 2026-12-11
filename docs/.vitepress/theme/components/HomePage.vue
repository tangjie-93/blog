<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { withBase } from 'vitepress'
import { articleGroups, postCategory } from '../../articleTaxonomy.mjs'
import { data as posts } from '../../posts.data'
import { createTagCatalog } from '../tags'
import { uniqueArticles } from '../blog'
import { useI18n } from '../i18n'
import HomeReadingPaths from './components/HomeReadingPaths.vue'
import HeroDeepSpace from './HeroDeepSpace.vue'

const { isEn, tr, localePath } = useI18n()

const recentPosts = posts.slice(0, 6)
const tagCount = createTagCatalog(posts).entries.length
/** 与归档页保持同一口径：目录入口不算文章，同一 URL 只计一次。 */
const articlePosts = uniqueArticles(posts)
const articleCount = articlePosts.length
const groupCounts = Object.fromEntries(articleGroups.map(group => [
    group.id,
    articlePosts.filter(post => group.categories.includes(postCategory(post.url))).length,
])) as Record<string, number>
const maxGroupCount = Math.max(1, ...Object.values(groupCounts))

/** 按归档文章的真实月份统计写作节奏，用整段历史的柱形替代文字说明。 */
const monthOf = (post: { date: string }) => post.date.slice(0, 7)
const datedPosts = articlePosts.filter(post => /^\d{4}-\d{2}/.test(post.date))
const monthCounts = new Map<string, number>()
for (const post of datedPosts) monthCounts.set(monthOf(post), (monthCounts.get(monthOf(post)) ?? 0) + 1)
const firstMonth = datedPosts.reduce((min, post) => (monthOf(post) < min ? monthOf(post) : min), monthOf(datedPosts[0] ?? { date: '' }))
const lastMonth = datedPosts.reduce((max, post) => (monthOf(post) > max ? monthOf(post) : max), firstMonth)
const pulseKeys: string[] = []
if (firstMonth) {
    const [startYear, startMonth] = firstMonth.split('-').map(Number)
    const [endYear, endMonth] = lastMonth.split('-').map(Number)
    const months = (endYear - startYear) * 12 + (endMonth - startMonth) + 1
    for (let offset = 0; offset < months; offset++) {
        const date = new Date(Date.UTC(startYear, startMonth - 1 + offset, 1))
        pulseKeys.push(`${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`)
    }
}
const pulseCounts = pulseKeys.map(key => monthCounts.get(key) ?? 0)
const pulseMax = Math.max(1, ...pulseCounts)
/** 每年只在首月标注一次，标签横跨该年剩余月份；首年从起始月份算起，避免跨年重叠。 */
const pulseYears = pulseKeys
    .map((key, index) => {
        if (index === 0) {
            const monthsLeft = 13 - Number(key.slice(5, 7))
            return { label: key.slice(0, 4), index, span: Math.min(monthsLeft, pulseKeys.length - index) }
        }
        if (!key.endsWith('-01')) return null
        return { label: key.slice(0, 4), index, span: Math.min(12, pulseKeys.length - index) }
    })
    .filter(year => year !== null)
/** 英文站把专题入口指向 /en/articles，文案随语言切换。 */
const topics = computed(() => [
    { group: 'languages', icon: '{ }', title: '语言与标准', summary: '理解语法，打牢运行机制。', description: 'JavaScript · TypeScript · CSS · HTTP', url: '/articles/?group=languages' },
    { group: 'engineering', icon: '⌘', title: '框架与工程', summary: '理解框架，构建可靠应用。', description: 'Vue · React · Node.js · Git', url: '/articles/?group=engineering' },
    { group: 'ai', icon: '>_', title: 'AI 与智能应用', summary: '拆解模型，动手验证想法。', description: '模型原理 · RAG · Agent · 工具箱', url: '/articles/?group=ai' },
    { group: 'backend', icon: '↔', title: '后端开发', summary: '连接服务与数据，补全视角。', description: 'Python · Java · 数据库 · Linux', url: '/articles/?group=backend' },
    { group: 'graphics', icon: '◈', title: '图形与交互', summary: '理解渲染，探索三维交互。', description: 'WebGL · Three.js · 渲染基础', url: '/articles/?group=graphics' },
    { group: 'source', icon: '</>', title: '源码与算法', summary: '读懂源码，练习拆解问题。', description: '数据结构 · 算法 · jQuery 源码', url: '/articles/?group=source' },
    { group: 'indie', icon: '↗', title: '独立开发与出海', summary: '验证需求，把产品带向市场。', description: '产品验证 · 海外收款 · 获客运营', url: '/articles/?group=indie' },
].map(topic => ({
    ...topic,
    title: tr(topic.title),
    summary: tr(topic.summary),
    description: tr(topic.description),
    url: isEn.value ? `/en${topic.url}` : topic.url,
})))
const panels = [
    { id: 'home-topics', label: '知识专题' },
    { id: 'home-latest', label: '最近文章' },
    { id: 'home-paths', label: '阅读路线' },
] as const
const activePanel = shallowRef<(typeof panels)[number]['id']>(panels[0].id)
const workspace = useTemplateRef<HTMLElement>('workspace')

/** 切换分区时从顶部开始阅读。 */
function selectPanel(id: (typeof panels)[number]['id']): void {
    activePanel.value = id
    workspace.value?.scrollTo({ top: 0, behavior: 'instant' })
}
</script>

<template>
    <main class="home-page" :class="{ 'home-page--en': isEn }">
        <section class="home-page__hero" aria-labelledby="home-title">
            <HeroDeepSpace />
            <div class="home-page__intro">
                <p class="home-page__eyebrow"><span /> A DEVELOPER’S DIGITAL GARDEN</p>
                <h1 id="home-title">{{ tr('保持好奇，探索') }}<span>{{ tr('技术边界。') }}</span></h1>
                <p class="home-page__description">{{ tr('你好，我是 Tang Jie。记录前端、AI 与工程实践。') }}</p>
            </div>
            <div class="home-page__hero-controls">
                <div class="home-page__actions">
                    <a class="home-page__primary" :href="localePath('/articles/')">{{ tr('探索文章') }} <span aria-hidden="true">↗</span></a>
                    <a class="home-page__secondary" :href="withBase('/skills/')">{{ tr('AI 工具箱') }} <span aria-hidden="true">↗</span></a>
                    <a class="home-page__secondary" :href="withBase('/mindmap/')">{{ tr('文章脑图') }} <span aria-hidden="true">↗</span></a>
                </div>
                <div class="home-page__stats">
                    <a :href="localePath('/articles/')"><strong>{{ articleCount }}</strong><span>{{ tr('篇技术笔记') }}</span></a>
                    <a :href="localePath('/tags/')"><strong>{{ tagCount }}</strong><span>{{ tr('个知识标签') }}</span></a>
                </div>
            </div>
        </section>
        <a class="home-page__pulse" :href="localePath('/timeline/')" :aria-label="isEn ? `Writing rhythm: ${firstMonth.slice(0, 4)}–${lastMonth.slice(0, 4)}, ${articleCount} notes. View timeline` : `写作节奏：${firstMonth.slice(0, 4)} 至 ${lastMonth.slice(0, 4)} 共 ${articleCount} 篇笔记，查看时间线`">
            <span class="home-page__pulse-label">ACTIVITY</span>
            <span class="home-page__pulse-chart">
                <span class="home-page__pulse-bars" :style="{ '--cols': pulseCounts.length }" aria-hidden="true"><i v-for="(count, index) in pulseCounts" :key="pulseKeys[index]" :class="{ 'is-empty': !count }" :style="{ '--fill': `${count / pulseMax * 100}%` }" :title="`${pulseKeys[index]} · ${count} ${isEn ? 'notes' : '篇'}`" /></span>
                <span class="home-page__pulse-years" :style="{ '--cols': pulseCounts.length }" aria-hidden="true"><b v-for="year in pulseYears" :key="year.label" :style="{ gridColumn: `${year.index + 1} / span ${year.span}` }">{{ year.label }}</b></span>
            </span>
        </a>
        <div class="home-page__switcher" role="group" :aria-label="tr('首页分区')">
            <button v-for="panel in panels" :key="panel.id" type="button" class="blog-choice" :aria-pressed="activePanel === panel.id" :aria-controls="panel.id" @click="selectPanel(panel.id)">{{ tr(panel.label) }}</button>
        </div>
        <div ref="workspace" class="home-page__workspace" role="region" :aria-label="tr('首页内容')" tabindex="0">
            <section id="home-topics" class="home-page__panel home-page__section" :class="{ 'is-active': activePanel === 'home-topics' }" aria-labelledby="topics-title">
                <div class="home-page__heading"><h2 id="topics-title">{{ tr('让知识，彼此连接。') }}</h2><a :href="localePath('/articles/')">{{ tr('全部文章') }} <span aria-hidden="true">↗</span></a></div>
                <div class="home-page__topics">
                    <a v-for="(topic, index) in topics" :key="topic.title" class="home-page__topic" :class="{ 'home-page__topic--wide': index === topics.length - 1 }" :href="withBase(topic.url)">
                        <h3><span class="home-page__icon" aria-hidden="true">{{ topic.icon }}</span>{{ topic.title }}</h3>
                        <p class="home-page__topic-summary">{{ topic.summary }}</p>
                        <span class="home-page__topic-meter" aria-hidden="true"><span class="home-page__topic-bar"><i :style="{ transform: `scaleX(${Math.max(.05, groupCounts[topic.group] / maxGroupCount)})` }" /></span><span class="home-page__topic-count">{{ groupCounts[topic.group] }}<span class="home-page__topic-unit">{{ isEn ? 'posts' : '篇' }}</span></span></span>
                        <p class="home-page__topic-tech">{{ topic.description }}</p>
                    </a>
                </div>
            </section>
            <section id="home-latest" class="home-page__panel home-page__section" :class="{ 'is-active': activePanel === 'home-latest' }" aria-labelledby="latest-title">
                <div class="home-page__heading"><h2 id="latest-title">{{ tr('最近的思考与记录') }}</h2><a :href="localePath('/articles/')">{{ tr('文章归档') }} <span aria-hidden="true">↗</span></a></div>
                <div class="home-page__posts">
                    <a v-for="post in recentPosts" :key="post.url" class="home-page__post" :href="withBase(post.url)">
                        <div><div class="home-page__post-meta"><span>{{ post.tags[0] || tr('技术笔记') }}</span><time :datetime="post.date">{{ post.date || tr('持续积累') }}</time></div><h3>{{ post.title }}</h3></div><span class="home-page__post-arrow" aria-hidden="true">↗</span>
                    </a>
                </div>
            </section>
            <HomeReadingPaths id="home-paths" class="home-page__panel home-page__paths" :class="{ 'is-active': activePanel === 'home-paths' }" />
        </div>
    </main>
</template>

<style scoped>
.home-page {
    --home-gap: clamp(8px, 1.3dvh, 16px);
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    width: 100%;
    max-width: var(--blog-page-max-width);
    margin-inline: auto;
    padding: var(--home-gap) var(--blog-page-gutter);
    overflow-wrap: anywhere;
}
.home-page__hero {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 12px clamp(16px, 2vw, 28px);
    padding: clamp(10px, 1.7dvh, 22px) clamp(12px, 1.6vw, 24px);
    border: 1px solid var(--blog-border);
    border-radius: 14px;
    background: linear-gradient(120deg, var(--blog-panel), var(--vp-c-brand-soft));
    overflow: hidden;
    isolation: isolate;
}
/* 三维场景作为背景层，正文与操作区始终压在其上并保持可读。 */
.home-page__hero > .home-page__intro,
.home-page__hero > .home-page__hero-controls,
.home-page__hero > .home-page__eyebrow,
.home-page__hero > h1,
.home-page__hero > .home-page__description {
    position: relative;
    z-index: 1;
}
.home-page__eyebrow {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 6px;
    color: var(--vp-c-brand-1);
    font: 10px/1.6 var(--vp-font-family-mono);
    letter-spacing: 1px;
}
.home-page__eyebrow > span { flex: none; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.home-page h1 { margin: 0; font-size: clamp(20px, 2vw, 32px); line-height: 1.25; font-weight: 700; letter-spacing: -.7px; }
.home-page h1 span, .home-page__post-arrow { color: var(--vp-c-brand-1); }
/* 中英文案拼接时补一个空格，中文标题不需要。 */
.home-page--en h1 span::before { content: ' '; }
.home-page__description { margin-top: 4px; color: var(--vp-c-text-2); font-size: 13px; line-height: 1.6; }
.home-page__hero-controls { display: flex; align-items: center; gap: clamp(12px, 1.5vw, 20px); }
.home-page__actions { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.home-page__actions a {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 4px 12px;
    border: 1px solid var(--blog-border);
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    text-align: center;
}
.home-page__primary { background: var(--vp-c-brand-1); color: var(--blog-on-accent); }
.home-page__primary:hover { background: var(--vp-c-brand-2); }
.home-page__secondary { background: var(--vp-c-bg); }
.home-page__secondary:hover { background: var(--blog-hover-bg); }
.home-page__stats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; padding-inline-start: clamp(12px, 1.5vw, 20px); border-inline-start: 1px solid var(--blog-border); text-align: center; }
.home-page__stats > a { display: grid; gap: 2px; border-radius: 6px; color: inherit; white-space: nowrap; }
.home-page__stats > a:hover strong, .home-page__stats > a:focus-visible strong { color: var(--vp-c-brand-1); }
.home-page__stats strong { font: 21px/1.2 var(--vp-font-family-mono); }
.home-page__stats span { color: var(--blog-muted); font-size: 11px; line-height: 1.3; }
/* 整段历史的写作密度：用柱高替代文字，点开即进入完整时间线。 */
.home-page__pulse {
    display: flex;
    flex: none;
    align-items: center;
    gap: 10px;
    margin-top: var(--home-gap);
    padding: 5px 10px;
    border: 1px solid var(--blog-border);
    border-radius: 10px;
    background: var(--blog-panel);
    color: var(--vp-c-text-2);
    font: 10px/1.4 var(--vp-font-family-mono);
}
.home-page__pulse:hover { border-color: var(--blog-border-hover); background: var(--blog-hover-bg); }
.home-page__pulse-label { flex: none; color: var(--blog-muted); letter-spacing: .6px; white-space: nowrap; }
.home-page__pulse-chart { display: grid; flex: 1; gap: 3px; min-width: 0; }
.home-page__pulse-bars { display: grid; grid-template-columns: repeat(var(--cols, 24), minmax(0, 1fr)); gap: 1px; height: 26px; }
/* 每根柱子自带底槽，没有更新的月份也保留位置，整条读起来是连续的节奏。 */
.home-page__pulse-bars i { border-radius: 1px; background: linear-gradient(to top, var(--vp-c-brand-1) 0 var(--fill, 0%), transparent var(--fill, 0%)), color-mix(in srgb, var(--blog-border) 62%, transparent); }
.home-page__pulse-bars i.is-empty { background: color-mix(in srgb, var(--blog-border) 42%, transparent); }
.home-page__pulse-years { display: grid; grid-template-columns: repeat(var(--cols, 24), minmax(0, 1fr)); color: var(--blog-muted); font: 9px/1 var(--vp-font-family-mono); }
.home-page__pulse-years b { font-weight: 500; letter-spacing: .4px; white-space: nowrap; }
.home-page__switcher { display: none; }
.home-page__workspace {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    /* 用剩余高度分配两排空间，同时保留文字换行后的自然高度。 */
    grid-template-rows: minmax(min-content, 3fr) minmax(min-content, 2fr);
    gap: var(--home-gap);
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: none;
}
.home-page__workspace::-webkit-scrollbar { display: none; }
.home-page__workspace:focus-visible { outline: 2px solid var(--blog-focus-ring); outline-offset: 2px; }
.home-page__paths { grid-column: 1 / -1; }
.home-page__section {
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: clamp(10px, 1.7dvh, 20px);
    border: 1px solid var(--blog-border);
    border-radius: 14px;
    background: var(--blog-panel);
}
.home-page__heading { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 8px; }
.home-page h2 { margin: 0; font-size: 18px; line-height: 1.4; font-weight: 650; }
.home-page__heading > a { flex-shrink: 0; color: var(--vp-c-text-2); font-size: 12px; }
.home-page__heading > a:hover, .home-page__post:hover h3 { color: var(--vp-c-brand-1); }
.home-page__topics {
    --topic-columns: 3;
    --topic-gap: 8px;
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: var(--topic-gap);
}
.home-page__topic {
    /* 每排独立均分宽度，最后一排不用留空位。 */
    flex: 1 0 calc((100% - (var(--topic-columns) - 1) * var(--topic-gap)) / var(--topic-columns));
    display: flex;
    flex-direction: column;
    min-width: 0;
    padding: 11px;
    border: 1px solid var(--blog-border);
    border-radius: 8px;
    background: var(--vp-c-bg);
}
.home-page__topic:hover { border-color: var(--blog-border-hover); background: var(--blog-hover-bg); }
.home-page__topic h3 { display: flex; align-items: baseline; gap: 5px; font-size: 14px; line-height: 1.4; font-weight: 600; }
/* 三列与两列布局下第七张卡片独占整行，改为横向专题条，避免半屏空白。 */
@media (max-width: 1279px) {
    .home-page__topic--wide {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 4px 14px;
        padding-block: 11px;
    }
    .home-page__topic--wide h3 { flex: none; }
    .home-page__topic--wide .home-page__topic-summary { display: none; }
    .home-page__topic--wide .home-page__topic-meter { flex: 1 1 96px; margin-top: 0; }
    .home-page__topic--wide .home-page__topic-tech { margin: 0 0 0 auto; text-align: right; }
    .home-page__topic--wide::after { content: '↗'; color: var(--vp-c-brand-1); font: 15px/1 var(--vp-font-family-mono); }
}
.home-page__icon { flex: none; color: var(--vp-c-brand-1); font: 13px/1 var(--vp-font-family-mono); white-space: nowrap; }
/* 标题下补一句方向说明，卡片中段的留白因此变成有效信息。 */
.home-page__topic-summary { margin: 2px 0 0; color: var(--vp-c-text-2); font-size: 11.5px; line-height: 1.5; }
/* 篇数与占比条并排，标题因此可以独占一行。 */
.home-page__topic-meter { display: flex; align-items: center; gap: 8px; margin-top: 5px; }
.home-page__topic-count { display: inline-flex; align-items: baseline; flex: none; gap: 2px; color: var(--vp-c-text-1); font: 500 13px/1.4 var(--vp-font-family-mono); font-variant-numeric: tabular-nums; }
.home-page__topic-unit { color: var(--blog-muted); font: 400 10px/1.4 var(--vp-font-family-sans); }
/* 每条细线按该专题的文章量占最大值的比例填充，先看体量再看关键词。 */
.home-page__topic-bar { display: block; flex: 1; min-width: 0; height: 6px; overflow: hidden; border-radius: 3px; background: var(--blog-border); }
.home-page__topic-bar i { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, var(--vp-c-brand-1), color-mix(in srgb, var(--vp-c-brand-1) 25%, #6ea8ff)); transform-origin: left center; transition: transform .6s cubic-bezier(.2, .7, .2, 1); }
.home-page__topic-tech { margin-top: auto; padding-top: 6px; color: var(--blog-muted); font-size: 11px; line-height: 1.5; }
.home-page__posts { display: grid; flex: 1; }
.home-page__post { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 8px; padding: 5px 8px; margin-inline: -8px; border-top: 1px solid var(--blog-border); border-radius: 8px; transition: background .18s ease; }
.home-page__post:hover { background: var(--blog-hover-bg); }
.home-page__post-arrow { transition: transform .18s ease; }
.home-page__post:hover .home-page__post-arrow { transform: translate(2px, -2px); }
.home-page__post-meta { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 8px; color: var(--blog-muted); font-size: 11px; line-height: 1.5; }
.home-page__post-meta > span { color: var(--vp-c-brand-1); }
.home-page__post h3 { margin: 0; font-size: 13px; line-height: 1.5; font-weight: 600; }
@media (min-width: 1280px) {
    .home-page__topics { --topic-columns: 4; }
}
@media (min-width: 1280px) and (min-height: 800px) {
    /* 给三维场景留出可见高度，宽屏首屏不再是一条细带。 */
    .home-page__hero { grid-template-columns: max-content max-content minmax(0, 1fr); gap: 0 12px; min-height: clamp(96px, 13dvh, 128px); }
    .home-page__intro { display: contents; }
    .home-page__eyebrow { grid-column: 1 / -1; }
    .home-page__description { margin-top: 0; }
    .home-page__actions { flex: 1; }
    .home-page__actions a { gap: 4px; padding-inline: 6px; white-space: nowrap; }
}
/* 英文标题与说明更长，宽屏保持标题在上、操作区在右的两列布局，避免文字与按钮互相挤压。 */
.home-page--en .home-page__actions { grid-template-columns: repeat(3, max-content); }
@media (min-width: 1280px) and (min-height: 800px) {
    .home-page--en .home-page__hero { grid-template-columns: minmax(0, 1fr) auto; }
    .home-page--en .home-page__intro { display: block; }
    .home-page--en .home-page__eyebrow { grid-column: auto; }
    .home-page--en .home-page__actions { flex: none; }
    .home-page--en .home-page__actions a { padding-inline: 10px; }
}
@media (min-width: 1280px) and (max-height: 860px) {
    .home-page__eyebrow { display: none; }
    .home-page__hero { padding-block: 10px; }
}
@media (width < 1280px), (height < 800px) {
    .home-page__description, .home-page__stats { display: none; }
    .home-page__pulse { margin-top: 0; padding-block: 3px; }
    .home-page__pulse-bars { height: 18px; }
    .home-page__switcher { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin-block: var(--home-gap); }
    .home-page__switcher button { min-height: 36px; padding: 4px; border-radius: 6px; font-size: 13px; line-height: 1.4; }
    .home-page__workspace { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(min-content, 1fr); }
    .home-page__panel:not(.is-active) { display: none; }
}
@media (max-width: 600px) {
    .home-page__hero { grid-template-columns: minmax(0, 1fr); gap: 8px; }
    .home-page__actions { width: 100%; gap: 4px; }
    .home-page__actions a { padding-inline: 4px; }
    .home-page__actions a > span { display: none; }
    .home-page__topics { --topic-columns: 2; }
}
@media (max-height: 480px) {
    .home-page__eyebrow { display: none; }
    .home-page__hero { padding-block: 6px; }
}
</style>
