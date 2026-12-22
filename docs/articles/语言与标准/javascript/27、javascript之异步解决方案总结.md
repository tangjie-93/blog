---
title: JavaScript 之异步解决方案总结
date: '2020-03-17'
updated: '2026-12-22'
type: 技术
tags: javascript
note: 比较回调、`Promise`、`Generator` 和 `async/await`，用示例区分顺序执行、并发请求、错误传播和取消操作。
---

新代码通常用 `async/await` 编排异步流程，用 `Promise.all` 等方法处理彼此独立的任务。`await` 只暂停当前异步函数，不会把请求变成同步操作，也不会阻塞整个页面。

## 1、回调函数（`callback`）

回调是作为参数传给另一个函数的函数，本身不等于异步。比如 `Array.prototype.map` 同步调用回调，而 `setTimeout` 在之后的任务中执行回调。连续的异步操作依赖上一层结果时，嵌套回调会让成功和失败分支分散，难以复用和排查。

```js
setTimeout(() => console.log('回调'), 0)
console.log('当前代码先执行')
```

## 2、生成器（`Generator`）

生成器在 `yield` 处暂停，由调用方用 `next()` 恢复。下面先取出每一项的 `Promise`，再在完成后调用 `next(value)` 把结果传回生成器；`yield` 本身不会等待 `Promise`。手动迭代器还需要另行处理拒绝，现代代码通常直接用 `async/await`。
```js
function query(interval) {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(interval);
    }, interval);
  });
}
function* generator() {
  let value;
  value = yield query(1000);
  console.log("第一个请求", value);
  value = yield query(2000);
  console.log("第二个请求", value);
  value = yield query(3000);
  console.log("第三个请求", value);
}
let iterator = generator();
iterator.next().value.then((value) => {
    iterator.next(value).value.then(value=>{
        iterator.next(value).value.then(value=>{
            iterator.next(value);
        })
    });
});

```
## 3、`Promise`

`Promise` 表示异步操作的结果。`new Promise(executor)` 会立即调用 `executor`，但 `.then()` 注册的回调会异步执行。链上的失败会以拒绝状态传递，可在末尾用 `.catch()` 处理；如果没有处理，运行环境可能报告未处理的拒绝。把回调返回的 `Promise` 继续 `return`，后续环节才能等待它并接住错误。

```js
loadUser()
  .then(user => loadOrders(user.id))
  .then(renderOrders)
  .catch(showLoadError)
```

`Promise` 本身不负责取消或报告进度。阻止请求继续应使用底层接口提供的能力，比如给 `fetch` 传入 `AbortController` 的 `signal`；丢弃一个 `Promise` 并不会中止网络请求。

## 4、`async/await`：区分顺序与并发

后一步依赖上一步的结果时，用连续的 `await`。彼此独立且都要返回的任务，可以先发起请求再用 `Promise.all` 等待。下面假设 `loadUser`、`loadOrders`、`loadCatalog` 和 `loadPromotions` 是返回 `Promise` 的请求函数：

```js
async function loadPageData() {
  const user = await loadUser()
  const [orders, catalog, promotions] = await Promise.all([
    loadOrders(user.id),
    loadCatalog(),
    loadPromotions()
  ])
  return { user, orders, catalog, promotions }
}
```

`loadOrders` 需要用户编号，所以放在 `loadUser` 之后；目录和促销不依赖用户，这里为了让示例集中展示两种写法，放在同一组开始。如果首屏延迟重要，可以把两个独立请求与 `loadUser` 一并发起，再处理依赖用户编号的请求。

任一输入被拒绝时，`Promise.all` 会拒绝，但不会自动取消组内其他任务。页面允许只显示部分数据时，可以用 `Promise.allSettled` 分别处理结果。如果页面层负责显示错误，保留 `loadPageData()` 的拒绝让调用方捕获，不要在内部只打印日志后返回 `undefined`。

- 想了解 `await` 的后续代码何时运行，可看[浏览器执行原理与事件循环](./20、javascript之浏览器的执行原理.md)。
- 想了解历史上怎样驱动 `Generator`，可看[`co` 函数的理解](./11、co函数的理解.md)。
