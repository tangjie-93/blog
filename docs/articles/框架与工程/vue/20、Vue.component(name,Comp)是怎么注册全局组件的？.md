---
title: Vue.component(name,Comp)是怎么注册全局组件的？
date: '2020-06-10'
updated: '2026-12-22'
type: 技术
tags: vue
note: 结合 Vue 2 源码说明全局组件如何被规范化为构造函数、保存到组件注册表，并在模板解析时参与组件查找。
---

## 1、全局组件注册原理

在平时工作中，我们有时候会通过 `Vue.component(name,comp)` 来注册全局组件。但是你了解它注册的原理吧，下面我们将深入源码来解密。
```js
const ASSET_TYPES=['component','directive','filter']
function initAssetRegisters (Vue: GlobalAPI) {
  ASSET_TYPES.forEach(type => {
    //给Vue添加静态方法component、directive、filter
    Vue[type] = function (
        id: string,
        definition: Function | Object
    ): Function | Object | void {

        if (!definition) {
            return this.options[type + 's'][id]
        } else {
            /* istanbul ignore if */
            if (process.env.NODE_ENV !== 'production' && type === 'component') {
            validateComponentName(id)
            }
            if (type === 'component' && isPlainObject(definition)) {
                definition.name = definition.name || id
                //返回一个构造函数
                definition = this.options._base.extend(definition)
            }
            if (type === 'directive' && typeof definition === 'function') {
                definition = { bind: definition, update: definition }
            }
            //将该组件挂载到Vue.options.components对象上，相当于全局注册
            this.options[type + 's'][id] = definition
            return definition
        }
    }
  })
}
```

## 2、注册与解析分成两步

`initAssetRegisters` 给 `Vue` 构造函数安装 `component`、`directive` 和 `filter` 等静态方法。调用 `Vue.component(id, definition)` 时，方法会先校验组件名；传入普通对象时，再通过 `this.options._base.extend(definition)` 创建组件构造函数，最后把构造函数存入 `this.options.components[id]`。因此，全局注册不是把组件立即渲染到页面，而是先把组件定义登记到当前 `Vue` 构造函数的选项表中。

如果只传入组件名而不传 `definition`，同一个方法会从 `this.options.components[id]` 读取已注册的定义。这个 getter 分支常用于检查注册结果，也说明 `Vue.component` 同时承担“注册”和“查询”两种用途。

## 3、为什么注册时要调用 `extend`？

模板渲染最终需要一个可实例化的组件构造函数。普通对象只是组件选项，`extend` 会以当前 `Vue` 构造函数为基础生成子类，并继承基础构造函数的能力；接下来模板中的组件标签经过解析和选项合并后，才能由渲染器创建对应的组件实例。

大致链路是：

```text
Vue.component(name, options)
  → 校验名称
  → Vue.extend(options)
  → Vue.options.components[name] = constructor
  → 模板解析时查找组件定义
  → 创建组件 VNode 和实例
```

这也解释了全局注册的边界：在某个 `Vue` 构造函数上注册，会影响使用该构造函数及其派生子类的组件查找；它不是浏览器级别的全局变量。大型应用如果所有组件都全局注册，会让依赖关系不明显，也不利于按需加载；局部使用的组件通常更适合在组件选项中显式声明。