---
title: Webpack 的 Loader 机制
date: '2020-05-26'
updated: '2026-12-22'
type: 技术
tags: webpack
note: "围绕 `Webpack Loader` 的执行链和模块转换过程，说明 `Loader` 的职责、配置方式与编写自定义 `Loader` 时需要注意的输入输出。"
---

## 1、`Loader` 机制图解

<img src="../../../images/webpack/webpack原理.png" alt="Webpack Loader 执行链、模块转换和自定义 Loader 关系图" width="1400" height="2056" decoding="async">

## 2、Loader 解决什么问题

`Webpack` 默认只能理解 `JavaScript` 和 `JSON`。`Loader` 是构建过程中的转换器：它接收某种文件的源代码，经过处理后返回 `Webpack` 能继续解析的内容。例如，`babel-loader` 把较新的 `JavaScript` 语法转换为目标环境可以执行的语法，`css-loader` 把 `CSS` 文件转换成模块，资源模块把文件引用转换成最终资源地址。

一条规则通常由 `test`、`include`、`exclude` 和 `use` 组成：

```js
module.exports = {
  module: {
    rules: [
      {
        test: /\\.js$/,
        exclude: /node_modules/,
        use: [{ loader: 'babel-loader', options: { presets: ['@babel/preset-env'] } }]
      }
    ]
  }
}
```

## 3、Loader 链的执行顺序

配置数组通常从右到左执行。`use: ['style-loader', 'css-loader', 'postcss-loader']` 中，`postcss-loader` 先读取并处理源码，接着由 `css-loader` 解析 `@import` 和资源引用，最后 `style-loader` 把结果注入页面。这个顺序决定了前一个 `Loader` 的输出是否符合后一个 `Loader` 的输入约定。

`Loader` 的 `this` 上下文由 `Webpack` 提供，常用能力包括读取 `options`、调用 `this.callback` 返回多个结果、调用 `this.async` 切换到异步模式，以及通过 `this.addDependency` 声明额外依赖。不要把 `Loader` 当作普通函数直接调用，否则无法获得这些构建上下文。

## 4、实现一个最小 Loader

一个同步 `Loader` 可以直接返回字符串。实际项目中还应使用 `getOptions` 校验配置，并通过 `this.callback` 返回 `sourceMap` 或错误信息：

```js
// uppercase-loader.js
module.exports = function uppercaseLoader(source) {
  const options = this.getOptions?.() || {}
  const suffix = options.suffix || ''
  return `${source.toUpperCase()}${suffix}`
}
```

如果处理过程包含文件读取、网络请求或其他异步操作，应调用 `const callback = this.async()`，在完成或失败时只调用一次 `callback(error, code, map)`。如果输入是 `Buffer`，可以在 Loader 上设置 `module.exports.raw = true`，这样 `Webpack` 不会先把源文件转换成字符串。

编写或排查 Loader 时，优先确认三个边界：输入类型是否正确、链上前一个 Loader 的输出是否符合预期，以及 Loader 是否声明了它依赖的文件。这样比只查看最终产物更容易定位构建问题。