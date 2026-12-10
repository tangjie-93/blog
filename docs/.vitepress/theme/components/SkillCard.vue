<template>
    <article class="skill-card" :class="{ 'skill-card--compact': compact }">
        <div class="skill-card__meta">
            <span class="skill-card__category"><i :style="{ background: categoryColor }" aria-hidden="true" />{{ categoryTitle }}</span>
            <span class="skill-card__source" :title="`${skillInvocation(skill)} · ${sourceLabel}`"><code>{{ skillInvocation(skill) }}</code>{{ sourceLabel }}</span>
        </div>
        <h2>{{ skill.title }}</h2>
        <p>{{ skill.summary }}</p>
        <div v-if="skill.scenarios.length" class="skill-card__when">
            <span>适用</span>
            <span class="skill-card__when-list"><b v-for="scenario in skill.scenarios.slice(0, 2)" :key="scenario" :title="scenario">{{ scenario }}</b></span>
        </div>
        <div class="skill-card__action"><SkillScenarios :skill="skill" /><SkillDocument :skill="skill" /></div>
    </article>
</template>

<script setup lang="ts">
import type { SkillEntry } from '../../../../src/types/skills'
import { computed } from 'vue'
import { skillCategories, skillCategoryColor, skillInvocation } from '../skillCatalog'
import SkillDocument from './SkillDocument.vue'
import SkillScenarios from './SkillScenarios.vue'

const props = defineProps<{ skill: SkillEntry; compact?: boolean }>()
const categoryTitle = computed(() => skillCategories.find(item => item.id === props.skill.category)?.title)
const categoryColor = computed(() => skillCategoryColor(props.skill.category))
const sourceLabel = computed(() => props.skill.source === 'personal' ? '个人技能' : props.skill.source === 'system' ? '系统技能' : `${props.skill.source} 插件`)
</script>

<style scoped>
.skill-card {
    display: flex; flex-direction: column; min-width: 0; padding: 16px; border: 1px solid var(--blog-border); border-radius: var(--blog-radius); background: var(--blog-panel); overflow-wrap: anywhere; box-shadow: var(--blog-surface-shadow);
    transition: border-color 180ms ease, box-shadow 180ms ease;
    &:hover, &:focus-within { border-color: var(--blog-border-hover); box-shadow: var(--blog-hover-shadow); }
    & .skill-card__meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; color: var(--blog-muted); font-size: 12px; flex-shrink: 0; }
    /* 分类圆点与能力矩阵同色，卡片和雷达能互相指认。 */
    & .skill-card__category { display: inline-flex; align-items: center; gap: 6px; }
    & .skill-card__category i { flex: none; width: 5px; height: 5px; border-radius: 50%; }
    & > h2 { display: -webkit-box; margin: 8px 0 4px; overflow: hidden; font-size: 17px; line-height: 1.5; -webkit-box-orient: vertical; -webkit-line-clamp: 2; flex-shrink: 0; }
    & > p { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; flex-shrink: 0; }
    & .skill-card__action { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; margin-top: auto; border-top: 1px solid var(--blog-border); padding-top: 6px; }
    & .skill-card__action :deep(.el-button--primary.is-plain) {
        --el-button-hover-bg-color: var(--blog-hover-bg);
        --el-button-hover-text-color: var(--vp-c-brand-1);
        --el-button-hover-border-color: var(--blog-selected-border);
        --el-button-active-bg-color: var(--blog-selected-bg);
        --el-button-active-text-color: var(--vp-c-brand-1);
        --el-button-active-border-color: var(--blog-selected-border);
    }
}
.skill-card {
    & .skill-card__source { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
    & .skill-card__source code { max-width: 12em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 10px/1.4 var(--vp-font-family-mono); }
    /* 真实场景回答“什么时候用”，两行贴在操作区上方，形成可扫读的卡片页脚。 */
    & .skill-card__when { display: flex; align-items: flex-start; gap: 8px; min-width: 0; margin-top: auto; padding-top: 8px; color: var(--vp-c-text-2); }
    & .skill-card__when > span { flex: none; padding-top: 1px; color: var(--vp-c-brand-1); font-size: 11px; letter-spacing: .5px; }
    & .skill-card__when-list { display: grid; gap: 1px; min-width: 0; font-size: 12.5px; line-height: 1.5; }
    & .skill-card__when-list b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 400; }
    & p, & li, & dd { font-size: 14px; line-height: 1.8; color: var(--vp-c-text-2); }
    & p { margin: 12px 0; }
}
/* 整屏分页时卡片高度由屏幕容量决定，压缩行高与间距以保证内容不被裁切。 */
.skill-card--compact {
    padding: 14px 16px;
    & .skill-card__meta { gap: 6px; font-size: 11px; line-height: 18px; }
    & > h2 { margin: 6px 0 2px; font-size: 16px; line-height: 1.4; }
    & > p { margin: 6px 0; font-size: 13px; line-height: 1.55; }
    & .skill-card__action { padding-top: 4px; }
    & .skill-card__action .el-button { min-height: 28px; font-size: 13px; }
}
</style>
