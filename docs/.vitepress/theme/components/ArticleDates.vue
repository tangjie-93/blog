<script setup lang="ts">
import { computed } from 'vue'
import type { BlogPost } from '../../../../src/types/blog'
import { formatPostDateTime } from '../blog'
import { useI18n } from '../i18n'

const props = defineProps<{ post: BlogPost, compact?: boolean }>()
const { tr } = useI18n()

/** 卡片里只保留一条最有信息量的日期，完整创建 / 更新时间放进悬浮提示。 */
const changed = computed(() => Boolean(props.post.updated) && props.post.updated !== props.post.date)
const compactLabel = computed(() => (changed.value ? tr('更新') : tr('创建')))
const compactDay = computed(() => (changed.value ? props.post.updated : props.post.date))
const fullTitle = computed(() => [
    props.post.date ? `${tr('创建')} ${formatPostDateTime(props.post.dateTime || props.post.date)}` : '',
    props.post.updated ? `${tr('更新')} ${formatPostDateTime(props.post.updatedTime || props.post.updated)}` : '',
].filter(Boolean).join(' · '))
</script>

<template>
    <div v-if="compact" class="article-dates">
        <span :title="fullTitle">{{ compactLabel }} <time v-if="compactDay" :datetime="compactDay">{{ compactDay }}</time><span v-else>{{ tr('未注明日期') }}</span></span>
    </div>
    <div v-else class="article-dates">
        <span>{{ tr('创建') }} <time v-if="post.date" :datetime="post.dateTime || post.date" :title="post.dateSource === 'git' ? 'Git 记录 · 北京时间' : post.dateTime ? '文章声明时间 · 北京时间' : '文章声明日期 · 时分未记录'">{{ formatPostDateTime(post.dateTime || post.date) }}</time><span v-else>{{ tr('未注明日期') }}</span></span>
        <span>{{ tr('更新') }} <time v-if="post.updated" :datetime="post.updatedTime || post.updated" :title="post.updatedSource === 'creation' ? '无后续修改记录，沿用创建时间' : post.updatedSource === 'git' ? 'Git 内容修改记录 · 北京时间' : post.updatedTime ? '文章声明时间 · 北京时间' : '文章声明日期 · 时分未记录'">{{ formatPostDateTime(post.updatedTime || post.updated) }}</time></span>
    </div>
</template>

<style scoped>
.article-dates {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 8px;
    color: var(--blog-muted, var(--vp-c-text-2));
    font-size: 12px;
    line-height: 1.5;

    & > span { white-space: nowrap; }
    & time { font-variant-numeric: tabular-nums; }
}
</style>
