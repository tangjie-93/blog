<template>
    <ElButton plain type="primary" native-type="button" aria-haspopup="dialog" :aria-label="`查看 ${skill.title} 的应用场景`" @click="openDialog">应用场景</ElButton>
    <ElDialog v-if="dialogCreated" v-model="dialogVisible" :title="`${skill.title} · 应用场景`" width="min(1120px, calc(100vw - 24px))" align-center append-to-body destroy-on-close class="vp-raw" @closed="dialogCreated = false">
        <div class="skill-scenarios__content blog-scrollbar">
            <ToolboxScenarios :initial-skill="skill.id" entry-hash="" detail-only />
        </div>
    </ElDialog>
</template>

<script setup lang="ts">
import type { SkillEntry } from '../../../../src/types/skills'
import { shallowRef } from 'vue'
import { ElButton, ElDialog } from 'element-plus'
import ToolboxScenarios from './ToolboxScenarios.vue'

defineProps<{ skill: SkillEntry }>()
const dialogCreated = shallowRef(false)
const dialogVisible = shallowRef(false)

/** 打开当前技能的应用场景，关闭后销毁内容以重置示例与复制反馈。 */
function openDialog(): void {
    dialogCreated.value = true
    dialogVisible.value = true
}
</script>

<style scoped>
.skill-scenarios__content {
    max-height: calc(100dvh - 160px);
    overflow: auto;
    overscroll-behavior: contain;
}
</style>
