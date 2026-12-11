<template>
    <div class="toolbox-handbook vp-raw" :class="{ 'toolbox-handbook--library': section === 'library' }">
        <h1 class="toolbox-handbook__sr">AI 工具箱</h1>
        <main class="toolbox-handbook__main" :aria-label="sectionTitle">
            <SkillLibrary v-if="section === 'library'" :key="locationHash" :entry-hash="locationHash" :initial-kind="initialKind" :initial-category="initialCategory" />
            <ToolboxScenarios v-else :key="locationHash" :entry-hash="locationHash" :initial-skill="params.get('skill') || ''" />
        </main>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import { skillCategories } from '../skillCatalog'
import SkillLibrary from './SkillLibrary.vue'
import ToolboxScenarios from './ToolboxScenarios.vue'

const kinds = ['skill', 'agent', 'rule', 'plugin', 'mcp'] as const
const locationHash = shallowRef('')
const section = computed(() => locationHash.value.split('?')[0] === '#/scenarios' ? 'scenarios' : 'library')
const sectionTitle = computed(() => section.value === 'library' ? '能力目录' : '应用场景')
const params = computed(() => new URLSearchParams(locationHash.value.split('?')[1]))
const initialKind = computed(() => kinds.find(kind => kind === params.value.get('kind')) ?? 'all')
const initialCategory = computed(() => skillCategories.find(item => item.id === params.value.get('category'))?.id ?? '')

/** 同步当前章节。 */
function syncLocation(): void {
    locationHash.value = window.location.hash
}

onMounted(() => {
    syncLocation()
    window.addEventListener('popstate', syncLocation)
    window.addEventListener('hashchange', syncLocation)
})
onUnmounted(() => {
    window.removeEventListener('popstate', syncLocation)
    window.removeEventListener('hashchange', syncLocation)
})
</script>

<style scoped>
.toolbox-handbook {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-height: calc(100svh - var(--vp-nav-height));
    & .toolbox-handbook__main { min-width: 0; padding: 24px clamp(16px, 2.2vw, 24px); }
    /* 页面视觉上没有大标题，但搜索引擎和读屏仍需要一个真实 h1。 */
    & .toolbox-handbook__sr {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }
    @media (min-width: 960px) {
        &.toolbox-handbook--library {
            height: calc(100dvh - var(--vp-nav-height) - var(--vp-layout-top-height, 0px));
            min-height: 0;
            grid-template-rows: minmax(0, 1fr);
        }
    }
}
</style>
