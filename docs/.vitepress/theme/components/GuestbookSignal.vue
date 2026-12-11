<template>
    <main ref="root" class="signal-page">
        <header class="signal-page__head">
            <div>
                <p class="signal-page__kicker">SIGNAL / TOWER</p>
                <h1>{{ tr('留言板') }}<span aria-hidden="true">{{ tr('信号塔') }}</span></h1>
                <p class="signal-page__summary">{{ tr('欢迎交流技术、分享想法，也可以在这里留下对博客的建议。') }}</p>
            </div>
            <div class="signal-page__status">
                <span class="signal-page__led" aria-hidden="true" />
                <p><b>CHANNEL ONLINE</b><small>{{ signalCount === null ? 'WALINE / GUESTBOOK' : isEn ? `${signalCount} signals on the channel` : `${signalCount} 条信号在信道里` }}</small></p>
            </div>
        </header>

        <section class="signal-band" aria-hidden="true">
            <svg class="signal-band__waves" viewBox="0 0 1200 90" preserveAspectRatio="none" focusable="false">
                <path class="signal-band__base" d="M0 56 Q 15 38 30 56 T 60 56 T 90 56 T 120 56 T 150 56 T 180 56 T 210 56 T 240 56 T 270 56 T 300 56 T 330 56 T 360 56 T 390 56 T 420 56 T 450 56 T 480 56 T 510 56 T 540 56 T 570 56 T 600 56 T 630 56 T 660 56 T 690 56 T 720 56 T 750 56 T 780 56 T 810 56 T 840 56 T 870 56 T 900 56 T 930 56 T 960 56 T 990 56 T 1020 56 T 1050 56 T 1080 56 T 1110 56 T 1140 56 T 1170 56 T 1200 56" />
                <path class="signal-band__pulse" d="M0 56 Q 15 38 30 56 T 60 56 T 90 56 T 120 56 T 150 56 T 180 56 T 210 56 T 240 56 T 270 56 T 300 56 T 330 56 T 360 56 T 390 56 T 420 56 T 450 56 T 480 56 T 510 56 T 540 56 T 570 56 T 600 56 T 630 56 T 660 56 T 690 56 T 720 56 T 750 56 T 780 56 T 810 56 T 840 56 T 870 56 T 900 56 T 930 56 T 960 56 T 990 56 T 1020 56 T 1050 56 T 1080 56 T 1110 56 T 1140 56 T 1170 56 T 1200 56" />
                <path class="signal-band__base signal-band__base--alt" d="M0 68 Q 20 56 40 68 T 80 68 T 120 68 T 160 68 T 200 68 T 240 68 T 280 68 T 320 68 T 360 68 T 400 68 T 440 68 T 480 68 T 520 68 T 560 68 T 600 68 T 640 68 T 680 68 T 720 68 T 760 68 T 800 68 T 840 68 T 880 68 T 920 68 T 960 68 T 1000 68 T 1040 68 T 1080 68 T 1120 68 T 1160 68 T 1200 68" />
            </svg>
            <span class="signal-band__tower">
                <svg viewBox="0 0 28 34" focusable="false">
                    <circle cx="14" cy="5" r="2.2" fill="currentColor" />
                    <path d="M8.6 8.6a8 8 0 0 1 10.8 0M5.4 5.4a12.4 12.4 0 0 1 17.2 0" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" opacity=".55" />
                    <path d="M14 7.6 8 31m6-23.4L20 31M10.2 22h7.6M11.4 15.6h5.2" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round" />
                </svg>
                <i v-if="pinged" :key="pingKey" class="signal-band__ripple" />
            </span>
            <p class="signal-band__hud">CH 01 <em>·</em> SIGNAL ONLINE</p>
            <span v-if="pinged" class="signal-band__flash">SIGNAL SENT</span>
        </section>

        <div class="signal-grid">
            <section class="signal-channel" :aria-label="tr('留言频道')">
                <header class="signal-channel__head">
                    <span class="signal-channel__code">CH 01</span>
                    <h2>{{ tr('留言频道') }}</h2>
                    <p>{{ tr('昵称 + 内容即可发送，邮箱只用于生成头像。') }}</p>
                </header>
                <div class="signal-channel__body"><Valine /></div>
            </section>

            <aside class="signal-side">
                <section class="signal-card">
                    <h2>{{ tr('信道说明') }}</h2>
                    <ol>
                        <li><b>01</b><span>{{ tr('昵称与内容必填，邮箱只用于生成头像，不会公开展示。') }}</span></li>
                        <li><b>02</b><span>{{ tr('支持楼中楼回复，回复会挂在原留言下方。') }}</span></li>
                        <li><b>03</b><span>{{ tr('留言实时写入 Waline，刷新页面后仍然保留。') }}</span></li>
                    </ol>
                </section>

                <section class="signal-card">
                    <h2>{{ tr('信号状态') }}</h2>
                    <dl class="signal-card__stats">
                        <div><dt>CHANNEL</dt><dd>Waline</dd></div>
                        <div><dt>STATUS</dt><dd class="is-online">ONLINE</dd></div>
                        <div><dt>SIGNALS</dt><dd>{{ signalCount === null ? '—' : signalCount }}</dd></div>
                    </dl>
                    <p class="signal-card__foot">{{ tr('提交后波纹会在塔顶亮起，代表信号已发出。') }}</p>
                </section>
            </aside>
        </div>
    </main>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import { useI18n } from '../i18n'

const { isEn, tr } = useI18n()

const root = useTemplateRef<HTMLElement>('root')
const signalCount = ref<number | null>(null)
const pinged = ref(false)
const pingKey = ref(0)

let innerObserver: MutationObserver | undefined
let hookedFrame: HTMLIFrameElement | undefined
let hookTimer = 0
let pingTimer = 0

/** 塔顶涟漪：提交按钮点击后给一次“信号已发出”的反馈。 */
function ping(): void {
    pingKey.value += 1
    pinged.value = true
    window.clearTimeout(pingTimer)
    pingTimer = window.setTimeout(() => { pinged.value = false }, 1500)
}

/** 只读取 Waline 已经渲染出的评论数，不额外发请求。 */
function syncSignals(doc: Document): void {
    const value = Number(doc.querySelector('.wl-count .wl-num')?.textContent?.trim())
    signalCount.value = Number.isFinite(value) ? value : null
}

function onSubmit(event: Event): void {
    const target = event.target as Element | null
    if (target?.closest?.('button.primary.wl-btn')) ping()
}

/** iframe 由 Waline 异步插入，srcdoc 的 body 可能晚于元素出现，挂载时轮询等待。 */
function attachWhenReady(): void {
    const frame = root.value?.querySelector<HTMLIFrameElement>('.signal-channel iframe')
    if (!frame || frame === hookedFrame) return
    const doc = frame.contentDocument
    if (!doc?.body) return
    hookedFrame = frame
    syncSignals(doc)
    doc.addEventListener('click', onSubmit, true)
    innerObserver?.disconnect()
    innerObserver = new MutationObserver(() => syncSignals(doc))
    innerObserver.observe(doc.body, { childList: true, subtree: true, characterData: true })
}

onMounted(() => {
    attachWhenReady()
    if (hookedFrame) return
    hookTimer = window.setInterval(() => {
        attachWhenReady()
        if (!hookedFrame) return
        window.clearInterval(hookTimer)
        hookTimer = 0
    }, 200)
    window.setTimeout(() => {
        if (!hookTimer) return
        window.clearInterval(hookTimer)
        hookTimer = 0
    }, 15000)
})

onBeforeUnmount(() => {
    window.clearInterval(hookTimer)
    innerObserver?.disconnect()
    window.clearTimeout(pingTimer)
    try {
        hookedFrame?.contentDocument?.removeEventListener('click', onSubmit, true)
    } catch {
        // iframe 已被销毁时无需清理监听。
    }
})
</script>

<style scoped>
.signal-page {
    position: relative;
    width: 100%;
    max-width: var(--blog-page-max-width);
    margin-inline: auto;
    padding: 24px var(--blog-page-gutter) 56px;
}
.signal-page__head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px 28px;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--blog-border);
}
.signal-page__kicker { margin: 0 0 6px; color: var(--vp-c-text-2); font: 10px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; }
.signal-page__head h1 { display: flex; align-items: baseline; gap: 12px; margin: 0; font-size: clamp(26px, 2.4vw, 36px); font-weight: 650; letter-spacing: -.6px; }
.signal-page__head h1 span { padding: 1px 8px; border: 1px solid var(--blog-border); border-radius: 4px; color: var(--vp-c-brand-1); font: 12px/1.8 var(--vp-font-family-mono); letter-spacing: 2px; }
.signal-page__summary { margin: 8px 0 0; color: var(--vp-c-text-2); font-size: 13px; }
.signal-page__status { display: flex; align-items: center; gap: 10px; text-align: right; }
.signal-page__status p { margin: 0; }
.signal-page__status b { display: block; color: var(--vp-c-brand-1); font: 10px/1.6 var(--vp-font-family-mono); letter-spacing: 1.6px; }
.signal-page__status small { color: var(--vp-c-text-3); font: 10px/1.6 var(--vp-font-family-mono); }
.signal-page__led { width: 6px; height: 6px; border-radius: 50%; background: var(--vp-c-brand-1); box-shadow: 0 0 10px var(--vp-c-brand-1); animation: signal-led 2.6s ease-in-out infinite; }

.signal-band {
    position: relative;
    height: 96px;
    margin-top: 16px;
    overflow: hidden;
    border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 26%, var(--blog-border));
    border-radius: 12px;
    background: radial-gradient(ellipse at 16% 60%, rgba(20, 60, 82, .55), transparent 62%), linear-gradient(150deg, #061019, #04090f 68%, #05101a);
    isolation: isolate;
}
.signal-band::after { content: ''; position: absolute; inset: 0; box-shadow: inset 0 0 70px 18px #01040a99; pointer-events: none; }
.signal-band__waves { position: absolute; inset: 0; width: 100%; height: 100%; }
.signal-band__base { fill: none; stroke: #58e5cb; stroke-width: 1.1; opacity: .2; }
.signal-band__base--alt { stroke: #6ea8ff; opacity: .14; }
.signal-band__pulse { fill: none; stroke: #7dffe7; stroke-width: 1.6; stroke-linecap: round; opacity: .85; stroke-dasharray: 30 186; animation: signal-travel 6s linear infinite; filter: drop-shadow(0 0 5px #58e5cb88); }
.signal-band__tower { position: absolute; left: 22px; top: 50%; display: grid; place-items: center; width: 46px; height: 46px; margin-top: -23px; color: #9fdcea; }
.signal-band__tower svg { width: 30px; height: 36px; }
.signal-band__ripple { position: absolute; left: 50%; top: 8px; width: 26px; height: 26px; margin: -13px 0 0 -13px; border: 1px solid #58e5cb; border-radius: 50%; animation: signal-ping 1.2s ease-out forwards; }
.signal-band__hud { position: absolute; left: 24px; bottom: 10px; margin: 0; color: #7f9db5; font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 1.6px; }
.signal-band__hud em { color: #4f6d84; font-style: normal; }
.signal-band__flash { position: absolute; right: 18px; top: 14px; color: #7dffe7; font: 9px/1.5 var(--vp-font-family-mono); letter-spacing: 2px; animation: signal-flash 1.5s ease-out both; }

.signal-grid { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; margin-top: 18px; align-items: start; }
.signal-channel {
    position: relative;
    padding: 14px;
    border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 18%, var(--blog-border));
    border-radius: 14px;
    background: var(--blog-panel);
}
.signal-channel::before { content: ''; position: absolute; top: 0; left: 22px; width: 74px; height: 1px; background: linear-gradient(90deg, var(--vp-c-brand-1), transparent); }
.signal-channel__head { display: flex; align-items: baseline; gap: 10px; padding: 0 2px; }
.signal-channel__code { padding: 1px 6px; border: 1px solid color-mix(in srgb, var(--vp-c-brand-1) 32%, var(--blog-border)); border-radius: 4px; color: var(--vp-c-brand-1); font: 9px/1.7 var(--vp-font-family-mono); letter-spacing: 1.4px; }
.signal-channel__head h2 { margin: 0; font-size: 15px; font-weight: 600; }
.signal-channel__head p { margin: 0 0 0 auto; color: var(--vp-c-text-3); font-size: 12px; }
.signal-channel__body :deep(.blog-comments h2) { display: none; }

.signal-side { display: grid; gap: 14px; }
.signal-card { padding: 16px 18px; border: 1px solid var(--blog-border); border-radius: 12px; background: var(--blog-panel); }
.signal-card h2 { margin: 0 0 10px; font-size: 13px; font-weight: 600; }
.signal-card ol { display: grid; gap: 10px; margin: 0; padding: 0; list-style: none; }
.signal-card li { display: grid; grid-template-columns: 20px minmax(0, 1fr); gap: 8px; color: var(--vp-c-text-2); font-size: 12.5px; line-height: 1.75; }
.signal-card li b { color: var(--vp-c-brand-1); font: 10px/1.9 var(--vp-font-family-mono); }
.signal-card__stats { display: grid; gap: 7px; margin: 0; }
.signal-card__stats div { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding-bottom: 6px; border-bottom: 1px dashed var(--blog-border); }
.signal-card__stats div:last-child { padding-bottom: 0; border-bottom: 0; }
.signal-card__stats dt { color: var(--vp-c-text-3); font: 9px/1.6 var(--vp-font-family-mono); letter-spacing: 1.4px; }
.signal-card__stats dd { margin: 0; color: var(--vp-c-text-1); font: 11px/1.6 var(--vp-font-family-mono); }
.signal-card__stats dd.is-online { color: var(--vp-c-brand-1); }
.signal-card__foot { margin: 12px 0 0; padding-top: 10px; border-top: 1px dashed var(--blog-border); color: var(--vp-c-text-3); font-size: 11.5px; line-height: 1.7; }

@keyframes signal-travel { to { stroke-dashoffset: -216; } }
@keyframes signal-ping { 0% { transform: scale(.45); opacity: 0; } 30% { opacity: .9; } 100% { transform: scale(3.4); opacity: 0; } }
@keyframes signal-flash { 0% { opacity: 0; transform: translateY(4px); } 18%, 68% { opacity: 1; transform: none; } 100% { opacity: 0; } }
@keyframes signal-led { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }

@media (max-width: 1099px) {
    .signal-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 767px) {
    .signal-page { padding-top: 18px; }
    .signal-page__status { text-align: left; }
    .signal-band { height: 82px; }
    .signal-band__hud { display: none; }
    .signal-channel { padding: 10px; }
    .signal-channel__head p { display: none; }
}
@media (prefers-reduced-motion: reduce) {
    .signal-page__led { animation: none; }
    .signal-band__pulse { animation: none; }
    .signal-band__ripple { animation-duration: .01ms; }
    .signal-band__flash { animation: none; opacity: 1; }
}
</style>
