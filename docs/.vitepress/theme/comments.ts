import type { CommentSettings } from '../../../src/types/blog.ts'

/** 构建隔离评论文档；转义脚本输入以保护包含特殊字符的标题和路径。 */
export function createCommentDocument(scriptUrl: string, styleUrl: string, path: string, title: string, settings: CommentSettings, lang = 'zh-CN'): string {
    const isEn = lang.toLowerCase().startsWith('en')
    const text = {
        htmlLang: isEn ? 'en' : 'zh-CN',
        loading: isEn ? 'Loading comments…' : '正在加载评论…',
        views: isEn ? 'Views: ' : '阅读量：',
        failed: isEn ? 'Comments are unavailable. Please refresh and try again.' : '评论暂时无法加载，请刷新页面重试。',
        placeholder: isEn ? 'Leave your thoughts…' : '留下你的想法…',
        published: isEn ? 'Published (Beijing time UTC+8)' : '发布时间（北京时间 UTC+8）',
        author: isEn ? 'Author' : '博主'
    }
    const config = JSON.stringify({ ...settings, path, title, scriptUrl, styleUrl }).replace(/</g, '\\u003c')
    return `<!doctype html>
<html lang="${text.htmlLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root { --panel:#fff; --text:#152b32; --muted:#597179; --border:#d5e2e3; --soft:#eef3f3; --brand:#087d70; }
:root[data-theme="dark"] { color-scheme:dark; --panel:#101b25; --text:#f1f5f9; --muted:#adbdcc; --border:#344657; --soft:#0d151e; --brand:#58e5cb; }
body { display:flow-root; margin:0; padding:24px; font:14px/1.6 system-ui,sans-serif; color:var(--text); background:var(--panel); overflow-wrap:anywhere; }
#comments { --waline-color:var(--text); --waline-bg-color:var(--panel); --waline-bg-color-light:var(--soft); --waline-bg-color-hover:var(--soft); --waline-border-color:var(--border); --waline-theme-color:var(--brand); --waline-active-color:var(--brand); --waline-info-color:var(--muted); --waline-disable-bg-color:var(--soft); --waline-disable-color:var(--muted); }
#message,.comment-visitors { color:var(--muted); }
.comment-visitors { margin:0 0 16px; font-size:12px; }
.comment-date { display:inline-block; margin-inline-start:8px; color:var(--muted); font-size:12px; }
.comment-author { margin-inline-start:8px; color:var(--brand); font-size:12px; }
@media (max-width:600px) { body { padding:16px; } }
/* 信号塔皮肤：时间轴节点、头像光晕与新留言入场，只覆盖外观。 */
.wl-cards { position:relative; }
.wl-cards:not(:empty)::before { content:''; position:absolute; inset-block:1.6em 1.9em; inset-inline-start:calc(.5em + 1.625rem); width:1px; background:linear-gradient(180deg,color-mix(in srgb,var(--brand) 45%,transparent),var(--border) 40%,transparent); pointer-events:none; }
.wl-cards .wl-user .wl-user-avatar { border:1px solid color-mix(in srgb,var(--brand) 52%,var(--border)); box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 10%,transparent),0 0 16px color-mix(in srgb,var(--brand) 26%,transparent); }
.wl-cards > .wl-card-item > .wl-card { margin:0 0 .55em; padding:.7em .9em .55em; border:1px solid var(--border); border-radius:.7em; background:color-mix(in srgb,var(--soft) 65%,transparent); }
.wl-card-item { animation:signal-card-in .45s ease-out both; }
@keyframes signal-card-in { from { opacity:0; transform:translateY(7px); } }
@media (max-width:600px) { .wl-cards:not(:empty)::before { inset-inline-start:calc(.5em + 1.125rem); } }
@media (prefers-reduced-motion:reduce) { .wl-card-item { animation:none; } }
/* 评论链接和表单控件保持原位，保留组件自身的悬停与聚焦反馈。 */
a[href],button,input,textarea,select,[role="button"] { transition:color 180ms ease,background-color 180ms ease; }
@media (prefers-reduced-motion:reduce) { a[href],button,input,textarea,select,[role="button"] { transition:none; } }
</style></head>
<body><p id="message" role="status">${text.loading}</p><p class="comment-visitors">${text.views}<span class="waline-pageview-count">—</span></p><div id="comments"></div>
<script>
const config=${config};
document.title=config.title;
let instance;
// Waline 没有完整时间渲染选项；只在隔离文档中读取已有响应，不额外请求评论。
const metadata=new Map();
const originalFetch=window.fetch;
function renderMetadata(){
    document.querySelectorAll('.wl-card-item').forEach(card=>{
        const item=metadata.get(card.id);
        const head=card.querySelector('.wl-head');
        if(!item||!head)return;
        let date=head.querySelector('.comment-date');
        if(!date){date=document.createElement('time');date.className='comment-date';head.querySelector('.wl-time')?.after(date);}
        if(date.dateTime!==item.iso){date.dateTime=item.iso;date.textContent=item.text;date.title='${text.published}';}
        let badge=head.querySelector('.comment-author');
        if(item.admin&&!badge){badge=document.createElement('span');badge.className='comment-author';badge.textContent='${text.author}';head.querySelector('.wl-nick')?.after(badge);}
        if(!item.admin)badge?.remove();
    });
}
function collectMetadata(value){
    if(!value||typeof value!=='object')return;
    if(Array.isArray(value)){value.forEach(collectMetadata);return;}
    if(value.objectId!=null&&typeof value.time==='number'&&Number.isFinite(value.time)){
        const date=new Date(value.time);
        if(Number.isFinite(date.getTime()))metadata.set(String(value.objectId),{iso:date.toISOString(),text:date.toLocaleString('sv-SE',{timeZone:'Asia/Shanghai',hour12:false}),admin:value.type==='administrator'});
    }
    collectMetadata(value.data);collectMetadata(value.children);
}
window.fetch=async(...args)=>{
    const response=await originalFetch.apply(window,args);
    const url=new URL(response.url);
    const server=new URL(config.serverURL);
    if(response.ok&&url.origin===server.origin&&url.pathname===server.pathname.replace(/[/]$/,'')+'/api/comment'){
        response.clone().json().then(data=>{collectMetadata(data);renderMetadata();}).catch(()=>{});
    }
    return response;
};
const metadataObserver=new MutationObserver(renderMetadata);
metadataObserver.observe(document.getElementById('comments'),{childList:true,subtree:true});
const resizeObserver=new ResizeObserver(()=>{
    // 读取内容自然高度并加上 iframe 边框，避免视口高度阻止评论区收缩。
    frameElement.style.height=Math.ceil(document.body.getBoundingClientRect().height)+2+'px';
});
resizeObserver.observe(document.body);
addEventListener('pagehide',()=>{resizeObserver.disconnect();metadataObserver.disconnect();window.fetch=originalFetch;instance?.destroy();},{once:true});
document.querySelector('.waline-pageview-count').dataset.path=config.path;
const script=document.createElement('script');
script.src=config.scriptUrl;
script.onerror=()=>{document.getElementById('message').textContent='${text.failed}'};
script.onload=()=>{
    try {
        instance=Waline.init({el:'#comments',serverURL:config.serverURL,path:config.path,pageview:true,lang:'${isEn ? 'en' : 'zh-CN'}',dark:'html[data-theme="dark"]',meta:['nick','mail'],requiredMeta:[],login:'disable',locale:{placeholder:'${text.placeholder}'},emoji:false,search:false,imageUploader:false});
        document.getElementById('message').remove();
    } catch(error) { document.getElementById('message').textContent='${text.failed}'; }
};
const style=document.createElement('link');
style.rel='stylesheet';
style.href=config.styleUrl;
style.onerror=script.onerror;
style.onload=()=>document.head.appendChild(script);
document.head.appendChild(style);
</script></body></html>`
}
