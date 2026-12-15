<template>
    <div class="visit-trend">
        <div
            class="visit-trend__plot"
            role="group"
            aria-label="每日浏览量趋势，使用左右方向键切换日期"
            @pointerleave="hoveredIndex = null"
            @keydown.esc.stop="hoveredIndex = selectedIndex = null"
        >
            <button
                v-for="(day, index) in series"
                :key="day.day"
                class="visit-trend__item"
                :class="{ 'is-active': activeIndex === index }"
                type="button"
                :tabindex="tabIndex === index ? 0 : -1"
                :aria-label="`${day.day}，浏览量 ${day.pv}，访客 ${day.uv}`"
                @pointerenter="onPointerEnter($event, index)"
                @focus="onFocus($event, index)"
                @blur="selectedIndex = null"
                @keydown="onKeydown($event, index)"
                @click="onClick($event, index)"
            >
                <span
                    class="visit-trend__bar"
                    :class="{ 'is-empty': day.pv === 0 }"
                    :style="{ height: `${day.pv / maxPv * 100}%` }"
                />
                <span v-if="index % labelStep === 0" class="visit-trend__label">
                    {{ shortDay.format(new Date(`${day.day}T00:00:00+08:00`)) }}
                </span>
            </button>
            <div v-if="activeDay" class="visit-trend__tooltip" :style="{ '--trend-anchor': tooltipAnchor }" aria-hidden="true">
                <strong>{{ activeDay.day }}</strong>
                <span>浏览量 <b>{{ activeDay.pv }}</b></span>
                <span>访客 <b>{{ activeDay.uv }}</b></span>
            </div>
        </div>
        <details class="visit-trend__details">
            <summary>查看每日数据</summary>
            <table>
                <thead><tr><th scope="col">日期</th><th scope="col">浏览量</th><th scope="col">访客</th></tr></thead>
                <tbody>
                    <tr v-for="day in series" :key="day.day">
                        <th scope="row">{{ day.day }}</th><td>{{ day.pv }}</td><td>{{ day.uv }}</td>
                    </tr>
                </tbody>
            </table>
        </details>
    </div>
</template>

<script setup lang="ts">
import type { TrendDay } from '../../../../src/types/visitStats'
import { computed, ref } from 'vue'

const props = defineProps<{ series: readonly TrendDay[] }>()

const hoveredIndex = ref<number | null>(null)
const selectedIndex = ref<number | null>(null)
const tabIndex = ref(0)
const activeIndex = computed(() => hoveredIndex.value ?? selectedIndex.value)
const activeDay = computed(() => activeIndex.value === null ? null : props.series[activeIndex.value])
const tooltipAnchor = computed(() => `${((activeIndex.value ?? 0) + 0.5) / props.series.length * 100}%`)
const maxPv = computed(() => Math.max(1, ...props.series.map(day => day.pv)))
const labelStep = computed(() => Math.ceil(props.series.length / 6))
const shortDay = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' })

/**
 * 鼠标或笔进入任意一列时立即展示数据；触屏留待轻点，避免滚动时弹出。
 * @param event 指针进入事件。
 * @param index 日期索引。
 */
function onPointerEnter(event: PointerEvent, index: number): void {
    if (event.pointerType !== 'touch') hoveredIndex.value = index
}

/**
 * 更新图表的 Tab 入口；键盘聚焦时显示当前日期。
 * @param event 聚焦事件。
 * @param index 日期索引。
 */
function onFocus(event: FocusEvent, index: number): void {
    tabIndex.value = index
    if ((event.currentTarget as HTMLButtonElement).matches(':focus-visible')) {
        hoveredIndex.value = null
        selectedIndex.value = index
    }
}

/**
 * 用方向键、Home 或 End 移动焦点，避免逐一 Tab 过最多 90 根柱子。
 * @param event 日期按钮上的键盘事件。
 * @param index 当前日期索引。
 */
function onKeydown(event: KeyboardEvent, index: number): void {
    const last = props.series.length - 1
    let next: number
    switch (event.key) {
        case 'ArrowLeft': next = Math.max(0, index - 1); break
        case 'ArrowRight': next = Math.min(last, index + 1); break
        case 'Home': next = 0; break
        case 'End': next = last; break
        default: return
    }
    event.preventDefault()
    const button = event.currentTarget as HTMLButtonElement
    button.parentElement?.querySelectorAll('button')[next]?.focus()
    hoveredIndex.value = null
    selectedIndex.value = next
}

/**
 * 轻点日期显示或收起数据；鼠标和悬停笔继续使用悬浮行为。
 * @param event 日期按钮上的点击事件。
 * @param index 日期索引。
 */
function onClick(event: MouseEvent, index: number): void {
    if (hoveredIndex.value === index) return
    const next = selectedIndex.value === index ? null : index
    const button = event.currentTarget as HTMLButtonElement
    button.focus({ preventScroll: true })
    hoveredIndex.value = null
    selectedIndex.value = next
}
</script>

<style scoped>
.visit-trend__plot { position: relative; display: flex; height: 172px; padding-top: 8px; }
.visit-trend__item {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    height: 100%;
    padding: 0 0 22px;
    display: flex;
    align-items: flex-end;
    border: 0;
    background: none;
    cursor: pointer;
    touch-action: manipulation;
}
.visit-trend__item.is-active { background: var(--vp-c-default-soft); }
.visit-trend__item:focus-visible { z-index: 1; outline: 1px solid var(--vp-c-brand-1); outline-offset: -1px; }
.visit-trend__bar {
    width: 100%;
    min-height: 3px;
    margin-inline: min(2px, 12%);
    border-radius: 3px 3px 1px 1px;
    background: linear-gradient(var(--vp-c-brand-1), color-mix(in srgb, var(--vp-c-brand-1) 35%, transparent));
}
.visit-trend__bar.is-empty { min-height: 2px; background: var(--blog-border); }
.visit-trend__item.is-active .visit-trend__bar { box-shadow: inset 0 0 0 1px var(--vp-c-text-2); }
.visit-trend__label {
    position: absolute;
    bottom: 4px;
    left: 0;
    font: 10px/1 var(--vp-font-family-mono);
    color: var(--vp-c-text-3);
    white-space: nowrap;
    pointer-events: none;
}
.visit-trend__tooltip {
    --trend-tooltip-width: min(10rem, 100%);
    position: absolute;
    z-index: 2;
    top: 0;
    left: clamp(0px, calc(var(--trend-anchor) - var(--trend-tooltip-width) / 2), calc(100% - var(--trend-tooltip-width)));
    width: var(--trend-tooltip-width);
    display: grid;
    gap: 2px;
    padding: 6px 10px;
    border: 1px solid var(--blog-border);
    border-radius: 8px;
    background: var(--vp-c-bg);
    box-shadow: var(--vp-shadow-2);
    color: var(--vp-c-text-2);
    font-size: 12px;
    line-height: 1.5;
    pointer-events: none;
}
.visit-trend__tooltip strong, .visit-trend__tooltip b { color: var(--vp-c-text-1); font-variant-numeric: tabular-nums; }
.visit-trend__tooltip span { display: flex; justify-content: space-between; gap: 4px; }
.visit-trend__details { font-size: 12px; color: var(--vp-c-text-2); }
.visit-trend__details summary { width: fit-content; cursor: pointer; }
.visit-trend__details table { width: 100%; margin-top: 8px; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.visit-trend__details th, .visit-trend__details td { padding: 4px; border-bottom: 1px solid var(--blog-border); text-align: right; }
.visit-trend__details th:first-child { text-align: left; }
</style>
