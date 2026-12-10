<template>
    <section class="capability-matrix" aria-labelledby="capability-matrix-title">
        <h2 id="capability-matrix-title" class="capability-matrix__sr">能力矩阵</h2>
        <div class="capability-matrix__chart">
            <svg viewBox="0 0 160 160" role="img" :aria-label="chartLabel">
                <title>{{ chartLabel }}</title>
                <line v-for="axis in spokes" :key="`axis-${axis.id}`" x1="80" y1="80" :x2="axis.tipX" :y2="axis.tipY" class="capability-matrix__axis" />
                <polygon v-for="ring in guideRings" :key="ring" :points="ring" class="capability-matrix__ring" />
                <polygon :points="polygon" class="capability-matrix__shape" />
                <template v-for="(spoke, index) in spokes" :key="spoke.id">
                    <line :x1="spoke.x" :y1="spoke.y" :x2="spokes[(index + 1) % spokes.length].x" :y2="spokes[(index + 1) % spokes.length].y" :stroke="spoke.color" class="capability-matrix__edge" :class="{ 'is-dim': active && active !== spoke.id && active !== spokes[(index + 1) % spokes.length].id }" />
                    <circle :cx="spoke.x" :cy="spoke.y" :r="hovered === spoke.id || active === spoke.id ? 4 : 2.6" :fill="spoke.color" class="capability-matrix__vertex" :class="{ 'is-dim': active && active !== spoke.id }" />
                </template>
                <circle cx="80" cy="80" r="23" class="capability-matrix__hub" />
                <text x="80" y="78" text-anchor="middle" class="capability-matrix__hub-value">{{ focused ? focused.count : total }}</text>
                <text x="80" y="91" text-anchor="middle" class="capability-matrix__hub-label">{{ focused ? '项' : 'SKILLS' }}</text>
            </svg>
            <p class="capability-matrix__hud" aria-hidden="true">{{ focused ? focused.title : 'SKILL DISTRIBUTION' }}</p>
        </div>
        <div class="capability-matrix__body">
            <div class="capability-matrix__head">
                <span class="capability-matrix__badge">CAPABILITY MATRIX</span>
                <span>{{ metrics }}</span>
            </div>
            <div class="capability-matrix__legend" role="group" aria-label="按技能领域筛选">
                <button v-for="spoke in spokes" :key="spoke.id" type="button" class="capability-matrix__item" :class="{ 'is-active': active === spoke.id }" :aria-pressed="active === spoke.id" :aria-label="`${spoke.title}，${spoke.count} 项技能，点击筛选`" @pointerenter="hovered = spoke.id" @pointerleave="hovered = ''" @focus="hovered = spoke.id" @blur="hovered = ''" @click="$emit('select', spoke.id)">
                    <i :style="{ background: spoke.color }" />
                    <span class="capability-matrix__item-title">{{ spoke.title }}</span>
                    <span class="capability-matrix__item-track"><b :style="{ width: `${spoke.share}%`, background: spoke.color }" /></span>
                    <b class="capability-matrix__item-count">{{ spoke.count }}</b>
                </button>
            </div>
            <p class="capability-matrix__note">{{ note }}</p>
        </div>
    </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { filterSkills, skillCategories, skills } from '../skillCatalog'

const props = defineProps<{ query: string; source: string; category: string; active: boolean; total: number }>()
defineEmits<{ select: [category: string] }>()

const HUE_START = 172
const HUE_SPAN = 100
const CENTER = 80
const INNER = 25
const OUTER = 72

const hovered = ref('')

/** 当前关键词与来源下的分布；忽略已选领域，雷达才不会被自己压扁。 */
const counts = computed(() => skillCategories.map((item, index) => ({
    id: item.id,
    title: item.title,
    count: filterSkills(skills, props.query, item.id, props.source).length,
    color: `hsl(${HUE_START + (HUE_SPAN * index) / Math.max(1, skillCategories.length - 1)}, 76%, 64%)`,
})))

/** 八个顶点：角度固定，半径线性映射条目数，短项就该显得短。 */
const spokes = computed(() => {
    const peak = Math.max(1, ...counts.value.map(item => item.count))
    return [...counts.value].sort((a, b) => b.count - a.count).map((item, index) => {
        const angle = (-90 + index * (360 / counts.value.length)) * (Math.PI / 180)
        const reach = INNER + (OUTER - INNER) * (item.count / peak)
        const point = (radius: number) => ({
            x: (CENTER + Math.cos(angle) * radius).toFixed(2),
            y: (CENTER + Math.sin(angle) * radius).toFixed(2),
        })
        const tip = point(OUTER)
        const vertex = point(reach)
        return {
            ...item,
            x: vertex.x, y: vertex.y,
            tipX: tip.x, tipY: tip.y,
            share: Math.round((item.count / peak) * 100),
        }
    })
})

const polygon = computed(() => spokes.value.map(spoke => `${spoke.x},${spoke.y}`).join(' '))
const guideRings = computed(() => [0.3, 0.62, 1].map(ratio => spansAt(ratio)))

/** 生成一圈等距八边形，作为雷达的刻度环。 */
function spansAt(ratio: number): string {
    const size = Math.max(1, spokes.value.length)
    const radius = INNER + (OUTER - INNER) * ratio
    return Array.from({ length: size }, (_, index) => {
        const angle = (-90 + index * (360 / size)) * (Math.PI / 180)
        return `${(CENTER + Math.cos(angle) * radius).toFixed(2)},${(CENTER + Math.sin(angle) * radius).toFixed(2)}`
    }).join(' ')
}

const active = computed(() => props.active && props.category ? props.category : '')
const focused = computed(() => spokes.value.find(spoke => spoke.id === (hovered.value || active.value)))
const total = computed(() => filterSkills(skills, props.query, '', props.source).length)
const metrics = computed(() => `${skills.length} 项技能 · ${skillCategories.length} 个领域 · 全站 ${props.total} 项资产`)
const chartLabel = computed(() => `技能领域分布：${spokes.value.map(spoke => `${spoke.title} ${spoke.count} 项`).join('，')}`)
const note = computed(() => focused.value
    ? `${focused.value.title} · ${focused.value.count} 项技能 · ${focused.value.id === active.value ? '再次点击取消筛选' : '点击筛选'}`
    : '雷达每个顶点到圆心的距离就是该领域的技能条目数，细项也照实呈现，不做压缩。')
</script>

<style scoped>
.capability-matrix {
    position: relative;
    display: flex;
    flex: none;
    gap: 14px;
    margin-bottom: 12px;
    padding: 8px 14px 8px 8px;
    border: 1px solid var(--blog-border);
    border-radius: var(--blog-radius);
    background: radial-gradient(circle at 70px 70px, rgba(88, 229, 203, .09), transparent 62%), var(--blog-panel);

    & .capability-matrix__chart {
        position: relative;
        flex: none;
        width: 186px;
        height: 186px;
        & svg { display: block; width: 100%; height: 100%; overflow: visible; }
    }
    & .capability-matrix__axis { stroke: var(--blog-border); stroke-width: 1; opacity: .55; }
    & .capability-matrix__ring { fill: none; stroke: var(--blog-border); stroke-width: 1; stroke-dasharray: 2 4; opacity: .7; }
    & .capability-matrix__shape {
        fill: rgba(88, 229, 203, .14);
        stroke: none;
    }
    & .capability-matrix__edge { stroke-width: 2; stroke-linecap: round; transition: opacity 180ms ease; }
    & .capability-matrix__vertex { transition: opacity 180ms ease, r 180ms ease; }
    & .capability-matrix__edge.is-dim, & .capability-matrix__vertex.is-dim { opacity: .18; }
    & .capability-matrix__hub { fill: var(--blog-panel); stroke: var(--blog-border); }
    & .capability-matrix__hub-value { fill: var(--vp-c-text-1); font: 600 21px var(--vp-font-family-mono); }
    & .capability-matrix__hub-label { fill: var(--blog-muted); font: 9px var(--vp-font-family-mono); letter-spacing: .8px; }
    & .capability-matrix__hud {
        position: absolute;
        left: 50%;
        bottom: -3px;
        width: 186px;
        margin: 0;
        transform: translateX(-50%);
        color: var(--blog-muted);
        font: 9px/1.4 var(--vp-font-family-mono);
        text-align: center;
        letter-spacing: .8px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    & .capability-matrix__body { display: flex; flex: 1; flex-direction: column; min-width: 0; gap: 6px; }
    & .capability-matrix__head {
        display: flex;
        align-items: center;
        gap: 8px;
        color: var(--blog-muted);
        font: 10px/1.5 var(--vp-font-family-mono);
        letter-spacing: .4px;
    }
    & .capability-matrix__badge {
        padding: 2px 7px;
        border: 1px solid var(--blog-border);
        border-radius: 999px;
        color: var(--vp-c-brand-1);
        letter-spacing: 1.3px;
    }
    & .capability-matrix__legend {
        display: grid;
        flex: 1;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 2px 18px;
        align-content: center;
    }
    & .capability-matrix__item {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        padding: 3px 6px;
        border: 1px solid transparent;
        border-radius: 6px;
        background: none;
        color: var(--vp-c-text-2);
        font-size: 12px;
        text-align: left;
        cursor: pointer;
        transition: background 160ms ease, border-color 160ms ease;

        & i { flex: none; width: 6px; height: 6px; border-radius: 50%; }
        & .capability-matrix__item-title { flex: none; max-width: 42%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        & .capability-matrix__item-track { flex: 1; min-width: 20px; height: 3px; border-radius: 2px; background: var(--blog-border); overflow: hidden; }
        & .capability-matrix__item-track b { display: block; height: 100%; border-radius: 2px; }
        & .capability-matrix__item-count { flex: none; width: 22px; color: var(--blog-muted); font: 600 11px var(--vp-font-family-mono); text-align: right; }
        &:hover, &:focus-visible { border-color: var(--blog-border); background: var(--blog-hover-bg); color: var(--vp-c-text-1); outline: none; }
        &.is-active { border-color: var(--vp-c-brand-1); background: rgba(88, 229, 203, .1); color: var(--vp-c-text-1); }
        &.is-active .capability-matrix__item-count { color: var(--vp-c-brand-1); }
    }
    & .capability-matrix__note { margin: 0; color: var(--blog-muted); font-size: 11px; line-height: 1.5; }
    & .capability-matrix__sr {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    @media (max-width: 959px) {
        flex-direction: column;
        align-items: center;
        & .capability-matrix__chart { width: 140px; height: 140px; }
        & .capability-matrix__hud { width: 140px; }
        & .capability-matrix__body { width: 100%; }
        & .capability-matrix__legend { grid-template-columns: minmax(0, 1fr); }
    }
    /* 矮屏优先保住卡片区：雷达收小、图例行收紧、说明行让位。 */
    @media (max-height: 800px) and (min-width: 960px) {
        & .capability-matrix__chart { width: 112px; height: 112px; }
        & .capability-matrix__hud { width: 112px; bottom: -4px; font-size: 8px; }
        & .capability-matrix__note { display: none; }
        & .capability-matrix__legend { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        & .capability-matrix__item { padding: 1px 4px; font-size: 11px; }
        & .capability-matrix__head { font-size: 9px; }
    }
}
</style>
