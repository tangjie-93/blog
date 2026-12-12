---
title: Proxy 和 Object.defineProperty 的对比
date: '2020-01-14'
updated: '2026-10-18'
type: 技术
tags: vue
note: Proxy和Object.defineProperty的对比
---

## 1、`Proxy` 的优势

+ `Proxy`可以直接监听整个对象而非属性。
+ `Proxy`可以直接监听数组的变化。
+ `Proxy`有13中拦截方法，如`ownKeys、deleteProperty、has` 等是 `Object.defineProperty` 不具备的。
+ `Proxy`返回的是一个新对象，我们可以只操作新的对象达到目的，而`Object.defineProperty`只能遍历对象属性直接修改;
+ `Proxy`做为新标准将受到浏览器产商重点持续的性能优化,也就是传说中的新标准的性能红利。

## 2、`Object.defineProperty` 的优势

+ 兼容性好，支持 IE9，而 `Proxy` 的存在浏览器兼容性问题,而且无法用 polyfill 磨平。

## 3、`Object.defineProperty` 的不足

+ `Object.defineProperty` 只能劫持对象的属性,因此我们需要对每个对象的每个属性进行遍历。
+ `Object.defineProperty`不能监听数组。是通过重写数据的那7个可以改变数据的方法来对数组进行监听的。
+ `Object.defineProperty` 也不能对 `es6` 新产生的 `Map`,`Set` 这些数据结构做出监听。
+ `Object.defineProperty`也不能监听新增和删除操作，通过 `Vue.set()`和 `Vue.delete`来实现响应式的。