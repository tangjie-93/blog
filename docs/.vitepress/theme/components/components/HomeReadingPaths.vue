<template>
    <section class="home-reading-paths" aria-labelledby="reading-paths-title">
        <div class="home-reading-paths__heading">
            <div><p class="home-reading-paths__eyebrow">03 / READING PATHS</p><h2 id="reading-paths-title">{{ tr('选一个方向，深入一点。') }}</h2></div>
            <p>{{ tr('从一个问题出发，把零散的知识串起来。') }}</p>
        </div>
        <div class="home-reading-paths__grid">
            <a v-for="path in paths" :key="path.title" class="home-reading-paths__card" :href="withBase(path.url)">
                <div class="home-reading-paths__label"><span>{{ path.label }}</span><span aria-hidden="true">↗</span></div>
                <h3>{{ path.title }}</h3>
                <p class="home-reading-paths__description">{{ path.description }}</p>
                <ol class="home-reading-paths__steps"><li v-for="(step, index) in path.stages" :key="step"><span>{{ index + 1 }}</span>{{ step }}</li></ol>
            </a>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { RAG_READING_PATH } from '../../../../../src/ragReadingPath'
import { useI18n } from '../../i18n'

const { isEn, tr } = useI18n()
const { site } = useData()

/** 目录筛选进入英文归档；具体专题文章仍指向中文原文。 */
const paths = computed(() => [
    {
        label: '01 / JAVASCRIPT', title: '读懂 JavaScript 的运行逻辑',
        description: '从语法到异步执行',
        stages: ['作用域与闭包', '原型与对象', '事件循环'],
        url: '/articles/?group=languages&topic=javascript',
    },
    {
        label: '02 / RAG', title: '从零搭建知识库问答',
        description: '从最小实现到排障',
        stages: RAG_READING_PATH.map(step => step.title),
        url: encodeURI(RAG_READING_PATH[0].path) + (site.value.cleanUrls ? '' : '.html'),
    },
    {
        label: '03 / WEBGL', title: '走进浏览器里的图形世界',
        description: '从管线到光照',
        stages: ['连接管线', '空间变换', '纹理光照'],
        url: '/articles/?group=graphics&topic=webgl',
    },
    {
        label: '04 / INDIE DEV', title: '独立开发与出海实战',
        description: '从验证到经营',
        stages: ['验证需求', '交付首版', '持续经营'],
        url: '/articles/going-global/',
    },
].map(path => ({
    ...path,
    title: tr(path.title),
    description: tr(path.description),
    stages: path.stages.map(tr),
    url: isEn.value && path.url.includes('?') ? `/en${path.url}` : path.url,
})))
</script>

<style scoped>
.home-reading-paths {
    display: flex;
    flex-direction: column;
    min-width: 0;
    & .home-reading-paths__heading { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; margin-bottom: 6px; }
    & .home-reading-paths__eyebrow { margin: 0; color: var(--vp-c-brand-1); font: 9px/1.6 var(--vp-font-family-mono); letter-spacing: 1px; }
    & h2 { margin: 0; font-size: 18px; line-height: 1.4; font-weight: 650; }
    & .home-reading-paths__heading > p { margin: 0; color: var(--blog-muted); font-size: 12px; line-height: 1.5; }
    & .home-reading-paths__grid { display: grid; flex: 1; grid-template-columns: minmax(0, 1fr); gap: 8px; }
    & .home-reading-paths__card { display: flex; flex-direction: column; min-width: 0; padding: 9px 12px; border: 1px solid var(--blog-border); border-radius: 10px; background: var(--blog-panel); transition: background .2s, border-color .2s; }
    & .home-reading-paths__card:hover { border-color: var(--blog-border-hover); background: var(--blog-hover-bg); }
    & .home-reading-paths__card:hover h3 { color: var(--vp-c-brand-1); }
    & .home-reading-paths__label { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; color: var(--vp-c-brand-1); font: 10px/1.5 var(--vp-font-family-mono); letter-spacing: 1px; }
    & h3 { margin: 0; font-size: 15px; line-height: 1.4; font-weight: 600; }
    & .home-reading-paths__description { margin: 3px 0 6px; color: var(--vp-c-text-2); font-size: 12px; line-height: 1.5; }
    /* 路线区占满卡片剩余高度，三步等距分布成一条时间轴，避免底部出现大块空白。 */
    & .home-reading-paths__steps { position: relative; display: grid; flex: 1; grid-auto-rows: 1fr; gap: 4px; margin: 7px 0 0; padding: 7px 0 0; border-top: 1px solid var(--blog-border); color: var(--vp-c-text-2); font-size: 11.5px; line-height: 1.5; list-style: none; }
    & .home-reading-paths__steps::before { content: ''; position: absolute; top: 16px; bottom: 6px; left: 7px; width: 1px; background: linear-gradient(180deg, color-mix(in srgb, var(--vp-c-brand-1) 55%, transparent), var(--blog-border)); }
    & .home-reading-paths__steps li { position: relative; display: flex; align-items: center; gap: 9px; }
    & .home-reading-paths__steps li > span { position: relative; z-index: 1; display: grid; place-items: center; flex-shrink: 0; width: 15px; height: 15px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 45%, var(--blog-border)); border-radius: 50%; background: var(--blog-panel); color: var(--vp-c-brand-1); font: 8px/1 var(--vp-font-family-mono); }
    @media (min-width: 768px) {
        & .home-reading-paths__heading > div { display: flex; align-items: baseline; gap: 12px; }
        & .home-reading-paths__grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 767px) {
        /* 手机上标题已经说明用途，副标题只会挤占路线空间。 */
        & .home-reading-paths__heading > p { display: none; }
    }
    @media (min-width: 1280px) {
        & .home-reading-paths__grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    }
    @media (prefers-reduced-motion: reduce) {
        & a { transition: none; }
    }
}
</style>
