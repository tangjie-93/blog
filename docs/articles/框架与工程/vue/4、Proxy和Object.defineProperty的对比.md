---
title: Proxy 和 Object.defineProperty 的对比
date: '2020-01-14'
updated: '2026-12-22'
type: 技术
tags: vue
note: 用最小对照示例解释为什么 `Vue 2` 需要 `Vue.set`，以及 `Vue 3` 如何通过 `Proxy` 感知新增、删除、数组索引和集合操作。
---

`Object.defineProperty` 拦截的是已经安装了访问器的属性，`Proxy` 拦截的是通过代理对象发起的操作。这个差别解释了为什么给对象新增属性时，`Vue 2` 经常要调用 `Vue.set`，而 `Vue 3` 可以直接给响应式代理赋值。

## 1、哪些操作可以被感知？

| 操作 | `Vue 2`：`Object.defineProperty` | `Vue 3`：`Proxy` |
| --- | --- | --- |
| 修改已有响应式属性 | 已安装的 `setter` 可以通知依赖 | 写入代理时进入 `set` 拦截器 |
| 新增、删除普通对象属性 | 不会触发已有访问器；用 `Vue.set` 或 `Vue.delete` 操作已观测的嵌套对象 | 可区分新增、更新和删除；仍须通过代理操作 |
| 直接写数组下标或 `length` | 不会触发框架的数组变更通知；用 `Vue.set` 或 `splice` | 写入代理时可感知下标和 `length` 变化 |
| `Map` / `Set` 的增删 | 不会自动把集合方法变为响应式 | 框架专门包装集合方法，追踪键及迭代依赖 |

## 2、用同一次新增操作做对照

```js
// Vue 2.6+：profile 是已观测的嵌套对象。
const state2 = Vue.observable({ profile: {} })
Vue.set(state2.profile, 'name', 'Lin')
Vue.delete(state2.profile, 'name')
```

```js
// Vue 3：通过 reactive 返回的代理操作。
import { reactive } from 'vue'

const state3 = reactive({ profile: {} })
state3.profile.name = 'Lin'
delete state3.profile.name
```

如果模板或计算属性读取了 `profile.name`，框架需要在写入时通知相应的依赖。`Vue 2` 的普通赋值不会给新属性安装访问器，`Vue.set` 补上了这一步并通知依赖。`Vue 3` 能从代理上收到新增操作，但如果保留原始对象并直接修改它，代理不会收到通知。

## 3、不要把语言能力等同于框架实现

`Object.defineProperty` 可以给某个已有数组下标定义访问器，并非完全不能处理数组；`Vue 2` 的限制来自它选择通过变异方法追踪数组，而不为每个下标安装访问器。反过来，一个空的 `Proxy` 也不会自动让 `Map` 或 `Set` 响应式：依赖收集、变更通知以及集合方法的绑定需要框架实现。应根据需要拦截的操作和目标运行环境选择方案，而不是假定 `Proxy` 一定更快。

- [查看 `Vue.delete` 如何通知依赖](./17、Vm.$delete的实现原理.md)
- [了解 `Vue 3` 如何收集依赖](../vue3/Vue3是如何进行依赖收集的.md)
- [对照 `Vue 2` 响应式限制](https://v2.vuejs.org/v2/guide/reactivity.html#Change-Detection-Caveats)和 [`Vue 3` 的响应式原理](https://vuejs.org/guide/extras/reactivity-in-depth.html)