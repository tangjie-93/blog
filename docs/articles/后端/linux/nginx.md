---
title: nginx常用知识点总结
date: '2020-01-14'
updated: '2026-11-21'
type: 技术
tags: nginx
note: "介绍 `Nginx` 的事件驱动模型及其与 `Node.js` 的分工，重点说明静态资源服务、反向代理和负载均衡等常见场景。"
---

**nginx是一款轻量级的`HTTP`服务器，采用事件驱动的异步非阻塞处理方式，时常用于服务器的反向代理和负载均衡。**
nginx和`node.js`的对比。
>nginx的优势：更擅长底层服务器端资源的处理。如静态资源处理转发，反向代理和负载均衡。
>node更擅长上层具体业务逻辑的处理。
## 1、什么是代理？
&#8195;&#8195;代理其实就是在client端和server端之间增加一层提供特殊服务的服务器，及代理服务器。
## 2、代理的分类
### 2.1 `2.1` 正向代理

<figure style="margin:22px 0">
<svg viewBox="0 0 760 280" width="100%" role="img" aria-label="正向代理拓扑：客户端与代理服务器同处局域网，代理转发请求到域外目标服务器，代理对用户是非透明的" xmlns="http://www.w3.org/2000/svg">
  <style>
    .ev6-flow { stroke-dasharray: 6 6; animation: ev6-flow 3.2s linear infinite; }
    @keyframes ev6-flow { to { stroke-dashoffset: -24; } }
    .ev6-pulse { animation: ev6-pulse 2.4s ease-in-out infinite; }
    @keyframes ev6-pulse { 0%,100% { opacity:.45 } 50% { opacity:1 } }
    @media (prefers-reduced-motion: reduce) { .ev6-flow, .ev6-pulse { animation: none; } }
    .ev6-t { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#d7e3f4 }
    .ev6-s { font: 11px ui-monospace, "SF Mono", Menlo, monospace; fill:#8fa3bf }
    .ev6-cn { font: 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; fill:#a9b8cd }
  </style>
  <defs>
    <marker id="ev6-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 Z" fill="#7fdcff"/>
    </marker>
  </defs>
  <rect x=".5" y=".5" width="759" height="279" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <text x="32" y="36" class="ev6-cn">正向代理：客户端与代理服务器同处局域网，代理对用户非透明</text>
  <rect x="24" y="62" width="376" height="164" rx="14" fill="none" stroke="#1d2c42" stroke-dasharray="5 5"/>
  <text x="40" y="86" class="ev6-s">LAN（同一局域网）</text>
  <rect x="210" y="96" width="132" height="22" rx="6" fill="#fbbf24" fill-opacity=".14" stroke="#fbbf24"/>
  <text x="276" y="112" class="ev6-cn" text-anchor="middle" fill="#fbbf24">非透明：用户需感知</text>
  <rect x="48" y="128" width="96" height="60" rx="10" fill="#0f1626" stroke="#1d2c42"/>
  <text x="96" y="152" class="ev6-cn" text-anchor="middle">客户端</text>
  <text x="96" y="172" class="ev6-s" text-anchor="middle">browser</text>
  <rect x="216" y="128" width="120" height="60" rx="10" fill="#0f1626" stroke="#7fdcff"/>
  <text x="276" y="152" class="ev6-cn" text-anchor="middle">代理服务器</text>
  <text x="276" y="172" class="ev6-s" text-anchor="middle">proxy</text>
  <path d="M152 158 H210" class="ev6-flow" fill="none" stroke="#7fdcff" stroke-width="1.6" marker-end="url(#ev6-arrow)"/>
  <rect x="568" y="128" width="140" height="60" rx="10" fill="#0f1626" stroke="#1d2c42"/>
  <text x="638" y="152" class="ev6-cn" text-anchor="middle">目标服务器</text>
  <text x="638" y="172" class="ev6-s" text-anchor="middle">域外站点</text>
  <path d="M338 158 H562" class="ev6-flow" fill="none" stroke="#7fdcff" stroke-width="1.6" marker-end="url(#ev6-arrow)"/>
  <text x="450" y="146" class="ev6-cn" text-anchor="middle">代理转发请求</text>
  <text x="32" y="256" class="ev6-cn">翻墙即典型正向代理：客户端主动把请求交给代理，代理再去访问墙外服务器并回传内容。</text>
</svg>
</figure>

&#8195;&#8195;代理服务器跟客户端处理同一个局域网（LAN）；代理对用户是非透明的，用户需要感自己知或者操作自己的请求被发送到代理服务器；然后代理服务器通过代理服务器的请求向域外服务器请求响应内容。我们常用的翻墙工具就是一个正向代理服务器，会把访问墙外服务器服务的的网络请求，代理到一个可以访问该网站的代理服务器proxy，这个代理服务器把墙外服务器上的资源获取，再转发给用户。如下图所示。
### 2.2 `2.2` 反向代理

<figure style="margin:22px 0">
<svg viewBox="0 0 760 300" width="100%" role="img" aria-label="反向代理拓扑：客户端请求进入代理，代理把请求分发到内网多台后端服务器，用户对代理无感知" xmlns="http://www.w3.org/2000/svg">
  <style>
    .ev7-flow { stroke-dasharray: 6 6; animation: ev7-flow 3.2s linear infinite; }
    @keyframes ev7-flow { to { stroke-dashoffset: -24; } }
    .ev7-pulse { animation: ev7-pulse 2.4s ease-in-out infinite; }
    @keyframes ev7-pulse { 0%,100% { opacity:.45 } 50% { opacity:1 } }
    @media (prefers-reduced-motion: reduce) { .ev7-flow, .ev7-pulse { animation: none; } }
    .ev7-t { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#d7e3f4 }
    .ev7-s { font: 11px ui-monospace, "SF Mono", Menlo, monospace; fill:#8fa3bf }
    .ev7-cn { font: 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; fill:#a9b8cd }
  </style>
  <defs>
    <marker id="ev7-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 Z" fill="#7fdcff"/>
    </marker>
  </defs>
  <rect x=".5" y=".5" width="759" height="299" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <text x="36" y="34" class="ev7-cn">反向代理：客户端只认识代理，后端服务器由代理转发</text>
  <rect x="188" y="44" width="540" height="220" rx="14" fill="none" stroke="#1d2c42" stroke-dasharray="5 5"/>
  <text x="204" y="66" class="ev7-s">LAN 内网</text>
  <rect x="34" y="120" width="104" height="68" rx="10" fill="#0f1626" stroke="#1d2c42"/>
  <text x="86" y="148" class="ev7-cn" text-anchor="middle">客户端</text>
  <text x="86" y="168" class="ev7-s" text-anchor="middle">browser</text>
  <text x="214" y="108" class="ev7-cn" fill="#5eead4">用户无感知</text>
  <path d="M138 154 H210" class="ev7-flow" fill="none" stroke="#7fdcff" stroke-width="1.6" marker-end="url(#ev7-arrow)"/>
  <rect x="214" y="120" width="118" height="68" rx="10" fill="#0f1626" stroke="#7fdcff"/>
  <text x="273" y="148" class="ev7-cn" text-anchor="middle">反向代理</text>
  <text x="273" y="168" class="ev7-s" text-anchor="middle">nginx</text>
  <rect x="556" y="60" width="144" height="52" rx="10" fill="none" stroke="#5eead4" stroke-opacity=".55" class="ev7-pulse"/>
  <rect x="560" y="64" width="136" height="44" rx="8" fill="#0f1626" stroke="#5eead4"/>
  <text x="628" y="92" class="ev7-cn" text-anchor="middle">后端 A</text>
  <rect x="556" y="128" width="144" height="52" rx="10" fill="none" stroke="#5eead4" stroke-opacity=".55" class="ev7-pulse"/>
  <rect x="560" y="132" width="136" height="44" rx="8" fill="#0f1626" stroke="#5eead4"/>
  <text x="628" y="160" class="ev7-cn" text-anchor="middle">后端 B</text>
  <rect x="556" y="196" width="144" height="52" rx="10" fill="none" stroke="#5eead4" stroke-opacity=".55" class="ev7-pulse"/>
  <rect x="560" y="200" width="136" height="44" rx="8" fill="#0f1626" stroke="#5eead4"/>
  <text x="628" y="228" class="ev7-cn" text-anchor="middle">后端 C</text>
  <path d="M336 148 C420 148 470 86 556 86" class="ev7-flow" fill="none" stroke="#7fdcff" stroke-width="1.5" marker-end="url(#ev7-arrow)"/>
  <path d="M336 154 H554" class="ev7-flow" fill="none" stroke="#7fdcff" stroke-width="1.5" marker-end="url(#ev7-arrow)"/>
  <path d="M336 160 C420 160 470 222 556 222" class="ev7-flow" fill="none" stroke="#7fdcff" stroke-width="1.5" marker-end="url(#ev7-arrow)"/>
  <text x="36" y="286" class="ev7-cn">Nginx 按负载均衡算法分发请求并做心跳检查，用户无感知后端变化。</text>
</svg>
</figure>

&#8195;&#8195;代理服务器跟内部服务器之间可以互相访问，属于同一个局域网（LAN）；代理对用户是透明的，即无感知，即加不加这个代理，用户都会通过相同的请求进行的。且不需要任何额外的操作；代理服务器通过代理内部服务器接收域外客户端的请求，并将请求发送到对应的内部服务器上。反向代理的意思——代理服务器。
**反向代理的好处？**
+ 1、安全及权限。使用反向代理后，用户端将无法直接访问正真的内容服务器，而是通过`Nginx`将没有权限或者危险的请求内容过滤掉，从而保证服务器的安全。
+ 2、负载均衡。一个网站上的内容可以部署到多态服务器上，形成一个集群。那么`Nginx`可以将接收到的客户端请求“均匀地”分配到这个集群中所有的服务器上（内部模块提供了多种负载均衡算法），从而实现服务器压力的负载均衡。同时`Nginx`还带有（服务器心跳检查功能），来检查服务器是否异常，从而保证客户端请求的稳定性。
## 3、nginx是什么？
&#8195;&#8195;`Nginx`是一个开源且高性能、可靠的`HTTP`中间件、代理服务器。
### 3.1常见的`HTTP`服务
&#8195;&#8195;HTTPD-Apache基金会、IIS-微软、GWS-Google。
### 3.2 `3.2` 为什么选择`Nginx`？
+ 1、IO多路复用epoll
    IO多路复用：多个描述符的`I/O`操作都能在一个线程内并发交替的顺序完成。这里的“复用”指的是复用同一个线程。
    IO多路复用的实现方式：select、poll、epoll
    `1.1` 什么是select？
    `1.2` select的缺点？
        1、能够监视文件描述符的数量存在最大限制
        2、线性扫描效率低下
    2、epoll模型
        1、每当FD就绪，采用系统的回调函数之间将fd放入，效率更高。
        2、最大连接无限制。
+ 2、轻量级
    1、功能模块少
    2、代码模块化
+ 3、`CPU`亲和(`affinity`)
    是一种把CPU核心和`Nginx`工作进程绑定的方式，把每个worker进程固定在一个CPU上执行，减少切换 `cpu` 的 `cache miss`，获得更好的性能。
+ 4、`sendfile`

## 4、`Nginx`反向代理可以做什么？
+ 1、快速实现简单的访问限制 
```javascript
    location / {
        deny  192.168.1.100;
        allow 192.168.1.10/200;
        allow 10.110.50.16;
        deny  all;
    }
```
+ 2、解决跨域
+ 3、适配PC与移动环境
+ 4、合并请求
+ 5、图片处理
+ 6、页面内容修改

