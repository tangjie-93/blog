<template>
    <section class="deploy-results" aria-label="每月费用估算">
        <h2>月费用账单（USD）</h2>
        <p role="status">
            {{ isExample ? '以下是预填示例。' : '以下按上次提交的用量估算。' }}
            {{ hasPendingChanges ? '输入已修改，请重新计算。' : '' }}
            {{ !isExample && !hasPendingChanges ? summary : '' }}
        </p>
        <div class="deploy-results__grid">
            <article v-for="estimate in estimates" :key="estimate.id" class="deploy-results__plan">
                <h3>{{ estimate.name }}</h3>
                <p>{{ estimate.description }}</p>
                <p v-if="estimate.unavailable">{{ estimate.unavailable }}</p>
                <template v-else>
                    <p class="deploy-results__total">{{ USD.format(estimate.total) }} <small>/ 月</small></p>
                    <dl>
                        <div v-for="line in estimate.lines" :key="line.label">
                            <dt>{{ line.label }}</dt><dd>{{ USD.format(line.amount) }}</dd>
                        </div>
                    </dl>
                </template>
                <p v-if="estimate.id === 'railway'" class="deploy-results__link">
                    <a href="https://jamestang.cn/go/deploy-cost-railway" target="_blank" rel="sponsored noopener">查看 Railway（推广链接）</a>
                    <small>从该链接购买符合条款的服务，本站可能获得佣金。</small>
                </p>
                <p v-else-if="estimate.id === 'digitalocean-self'" class="deploy-results__link">
                    <a href="https://jamestang.cn/go/deploy-cost-digitalocean" target="_blank" rel="noopener">查看 DigitalOcean Droplets</a>
                    <small>普通链接，不含返佣。</small>
                </p>
                <p v-else class="deploy-results__link">
                    <a href="https://www.digitalocean.com/pricing/managed-databases" target="_blank" rel="noopener">查看托管数据库定价</a>
                </p>
            </article>
        </div>
    </section>
</template>

<script setup lang="ts" name="deployCostResults">
import type { DeployCostResultsProps } from '../../../../src/types/deployCost'
import { computed } from 'vue'
import { USD } from '../deployCost'

const props = defineProps<DeployCostResultsProps>()
const summary = computed(() => props.estimates.map(estimate => `${estimate.name}：${estimate.unavailable ? '超出估算范围' : USD.format(estimate.total)}`).join('；'))
</script>

<style scoped>
.deploy-results {
    & .deploy-results__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 185px), 1fr)); gap: 12px; }
    & .deploy-results__plan { min-width: 0; display: flex; flex-direction: column; gap: 8px; padding: 16px; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: var(--vp-c-bg-soft); }
    & h3, & p { margin: 0; }
    & h3 { font-size: 16px; }
    & p, & dl { font-size: 14px; line-height: 1.55; }
    & > p { margin: 12px 0; }
    & .deploy-results__total { font-family: var(--vp-font-family-mono); font-size: 23px; font-weight: 600; }
    & small { color: var(--vp-c-text-2); font-size: 12px; }
    & dl { margin: 0; }
    & dl > div { display: flex; justify-content: space-between; align-items: baseline; gap: 5px; padding: 5px 0; border-top: 1px solid var(--vp-c-divider); }
    & dt { overflow-wrap: anywhere; }
    & dd { flex-shrink: 0; margin: 0; font-variant-numeric: tabular-nums; }
    & .deploy-results__link { margin-top: auto; padding-top: 6px; }
    & .deploy-results__link small { display: block; }
}
</style>
