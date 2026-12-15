<template>
    <div class="deploy-cost">
        <form class="deploy-cost__form" novalidate @submit.prevent="handleCalculate">
            <div class="deploy-cost__fields">
                <label v-for="field in DEPLOY_COST_FIELDS" :key="field.key">
                    {{ field.label }}
                    <input
                        v-model.number="input[field.key]"
                        type="number"
                        inputmode="decimal"
                        required
                        :min="field.min"
                        :max="field.max"
                        :step="field.step"
                        :aria-invalid="hasError && !valid[field.key] ? 'true' : undefined"
                    />
                </label>
                <label>
                    DigitalOcean 应用主机
                    <select v-model="input.droplet">
                        <option value="1gb">1 vCPU / 1 GiB / $6</option>
                        <option value="2gb">1 vCPU / 2 GiB / $12</option>
                    </select>
                </label>
            </div>
            <p class="deploy-cost__note">内存和 CPU 填运行时平均用量；为保守起见，以应用和数据库的合计检查主机容量。运行小时仅调整 Railway 的计算费，磁盘和 Droplet 默认整月保留。</p>
            <button type="submit">计算每月费用</button>
            <p v-if="hasError" role="alert">请检查高亮字段：不能留空或填负数，每月运行时间最多 744 小时；小时填整数，其余最多两位小数，并须在字段允许范围内。</p>
        </form>
        <DeployCostResults
            v-if="estimates"
            :estimates="estimates"
            :is-example="!hasCalculated"
            :has-pending-changes="hasPendingChanges"
        />
    </div>
</template>

<script setup lang="ts" name="deployCostCalculator">
import type { DeployCostInput } from '../../../../src/types/deployCost'
import { computed, reactive, shallowRef, ref } from 'vue'
import { trackDeployCostCompleted } from '../analytics'
import { DEFAULT_DEPLOY_COST, DEPLOY_COST_FIELDS, estimateDeployCost, isDeployCostFieldValid } from '../deployCost'
import DeployCostResults from './DeployCostResults.vue'

const input = reactive<DeployCostInput>({ ...DEFAULT_DEPLOY_COST })
const submitted = shallowRef<DeployCostInput>({ ...DEFAULT_DEPLOY_COST })
const hasCalculated = ref(false)
const hasError = ref(false)
const estimates = computed(() => estimateDeployCost(submitted.value))
const hasPendingChanges = computed(() => input.droplet !== submitted.value.droplet
    || DEPLOY_COST_FIELDS.some(({ key }) => input[key] !== submitted.value[key]))
const valid = computed(() => Object.fromEntries(DEPLOY_COST_FIELDS.map(field => [field.key, isDeployCostFieldValid(input[field.key], field)])))
let lastTrackedInput = ''

/** 提交有效用量并刷新结果；预填示例、无效提交与连续重复计算不上报。 */
function handleCalculate(): void {
    hasError.value = !estimateDeployCost(input)
    if (hasError.value) return
    submitted.value = { ...input }
    hasCalculated.value = true
    const key = JSON.stringify(submitted.value)
    if (key !== lastTrackedInput) {
        trackDeployCostCompleted()
        lastTrackedInput = key
    }
}
</script>

<style scoped>
.deploy-cost {
    margin: 22px 0;
    & .deploy-cost__form { padding: clamp(14px, 4vw, 24px); border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg-soft); }
    & .deploy-cost__fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 175px), 1fr)); gap: 14px; }
    & label { display: grid; gap: 5px; min-width: 0; font-size: 14px; font-weight: 600; }
    & input, & select { width: 100%; min-width: 0; min-height: 42px; padding: 5px 10px; border: 1px solid var(--vp-c-divider); border-radius: 6px; background: var(--vp-c-bg); color: var(--vp-c-text-1); }
    & input[aria-invalid='true'] { border-color: var(--vp-c-danger-1); }
    & input:focus-visible, & select:focus-visible, & button:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }
    & .deploy-cost__note { color: var(--vp-c-text-2); font-size: 14px; line-height: 1.65; }
    & button { min-height: 44px; padding: 6px 16px; border: 1px solid var(--vp-c-brand-1); border-radius: 8px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); font-weight: 600; }
    & [role='alert'] { margin-bottom: 0; color: var(--vp-c-danger-1); }
}
</style>
