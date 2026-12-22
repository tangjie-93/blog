<template>
    <span ref="anchor" hidden />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const anchor = ref<HTMLElement | null>(null)
let outlineObserver: MutationObserver | undefined
let sizeObserver: ResizeObserver | undefined

/** 仅滚动目录列表，让当前章节完整可见，不移动正文或阅读进度环。
 * @param list 目录条目的滚动容器。
 * @param link 当前高亮的章节链接。
 */
function revealOutlineLink(list: HTMLElement, link: HTMLElement): void {
    if (!list.clientHeight) return
    const viewport = list.getBoundingClientRect()
    const item = link.getBoundingClientRect()
    if (item.top < viewport.top) {
        list.scrollTop += item.top - viewport.top
    } else if (item.bottom > viewport.bottom) {
        list.scrollTop += item.bottom - viewport.bottom
    }
}

onMounted(() => {
    const outline = anchor.value?.closest('.VPDocAside')?.querySelector<HTMLElement>('.VPDocAsideOutline')
    if (!outline) return
    let previousLink: HTMLElement | null = null

    /** 复用 VitePress 的高亮结果；同一章节内滚动正文时，不打断手动浏览目录。
     * @param force 尺寸变化时重新检查当前章节是否可见。
     */
    function syncOutline(force = false): void {
        const list = outline?.querySelector<HTMLElement>('.VPDocOutlineItem.root')
        const link = list?.querySelector<HTMLElement>('.outline-link.active') ?? null
        if (list && link && (force || link !== previousLink)) revealOutlineLink(list, link)
        previousLink = link
    }

    outlineObserver = new MutationObserver(() => syncOutline())
    outlineObserver.observe(outline, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    sizeObserver = new ResizeObserver(() => syncOutline(true))
    sizeObserver.observe(outline)
    syncOutline()
})

onBeforeUnmount(() => {
    outlineObserver?.disconnect()
    sizeObserver?.disconnect()
})
</script>
