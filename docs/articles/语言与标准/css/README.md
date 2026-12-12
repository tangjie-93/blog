---
title: CSS 专题
date: '2020-01-14'
updated: '2026-12-12'
type: 技术
tags: css
note: 从盒模型、布局、选择器优先级到 BFC 与尺寸计算，整理 CSS 里最容易含糊的几个机制。
---

# CSS 专题

`CSS` 的难点不在于属性有多少，而在于几条规则会互相影响：盒模型决定宽高怎么算，`BFC` 决定外边距和浮动怎么表现，优先级决定哪条声明生效，定位与浮动决定元素摆在哪里。
本专题按“先把盒模型算清楚，再看布局方案，最后补选择器、层叠和尺寸细节”的顺序整理，适合写得出页面、但遇到“为什么这里高度不对”“为什么边距塌陷”时说不清原因的人。

## 1、盒模型与 `box-sizing`

```html
```
&#8195;&#8195;共分为2种类型：W3C标准盒模型（默认） 和 IE标准盒模型（怪异盒模型）。`CSS`盒子模式包括如下属性：外边距（`margin`）、边框（`border`）、内边距（`padding`）、内容（`content`） 
**css3中有一个新属性对应着盒模型。box-sizing: content-box|border-box|inherit;**

> `css3`属性`box-sizing`的`content-box`属性对应着`W3C`标准盒模型；  
> `css3`属性`box-sizing`的`border-box`(宽、高包括`border`)属性对应着IE标准盒模型；

## 2、`W3C` 标准盒模型：`content-box`（默认）

在W3C标准下,我们定义的元素的`width`值即为盒模型中的`content`的宽度值，`style`中定义的`height`即为盒模型中的`content`的高度值。
<img alt="w3c标准盒模型" src="../../../images/css/w3c标准盒模型.webp" width="1400" height="716" decoding="async">
<!-- ![](https://user-gold-cdn.xitu.io/2019/4/7/169f7d2f1a0610ec?w=1905&h=974&f=png&s=111613) -->
        
```js
元素的宽 = width(content的宽) + padding-left + padding-right + border-left + border-right

元素的高 = height(content的高) + padding-top + padding-bottom + border-top + border-bottom
```

## 3、`IE` 盒模型：`border-box`

<img src="../../../images/css/ie标准盒模型.webp" alt="ie标准盒模型" width="1400" height="720" loading="lazy" decoding="async">
<!-- ![](https://user-gold-cdn.xitu.io/2019/4/7/169f7d442ca565ab?w=1901&h=978&f=png&s=112557) -->
        
```css
元素的宽(style中定义的width) = width(padding-left + padding-right + border-left + border-right+content的宽)
元素的高(style中定义的height) = height(padding-top + padding-bottom + border-top + border-bottom+content的高)
```

## 4、学习路线

**盒模型与基础属性**：先把宽高怎么算、属性怎么继承搞清楚。

- [盒模型的 13 个属性](./2、js盒模型的13个常用属性.md)
- [CSS 常见基础问题总结](./7、css常见基础问题总结.md)
- [`attribute` 和 `property` 的区别](./8、attribute和property的区别.md)
- [`DOM` 常用操作元素的属性和方法](./3、dom常用操作元素的属性和方法.md)
- [`CSS` 属性继承总结](./9、css属性继承总结.md)
- [`background` 属性详解](./11、css3常见属性详解.md)

**布局方案**：从三栏、等分布局到居中，最后回到浮动与定位的取舍。

- [三栏布局的实现方式](./4、css之三栏布局.md)
- [`CSS` 实现等分布局的几种方式](./5、css实现等分布局的几种方式.md)
- [`CSS` 的常见布局方式总结](./6、css的常见布局方式总结.md)
- [宽高都等于父元素一半的子元素](./12、怎么创建一个宽高都等于父元素一半的子元素.md)
- [元素水平居中和垂直居中的几种方式](./13、元素水平居中和垂直居中的几种方式.md)
- [绝对定位 `absolute` 和浮动 `float` 的区别](./14、绝对定位absolute和浮动定位float的异同.md)
- [`float` 引起的问题和解决方案](./18、float引起的问题和解决方案.md)

**选择器、层叠与尺寸**

- [`CSS` 选择器的优先级](./10、css选择器的优先级.md)
- [对 `BFC` 的理解](./16、对BFC的理解.md)
- [分辨率和像素之间的关系](./15、分辨率和像素之间的关系.md)
- [窗口尺寸相关属性总结](./17、窗口尺寸相关属性总结.md)

## 5、阅读建议

1. 先读完本页的盒模型三节，把 `content-box` 与 `border-box` 的宽高换算写一遍。
2. 遇到布局问题按“先看有没有 `BFC`、再看定位与浮动、最后看宽高来源”的顺序排查。
3. 样式不生效时优先查优先级与继承，而不是逐个加 `!important`。

## 6、相关专题

- [`JavaScript` 专题](/articles/javascript/)：`DOM` 操作与样式计算经常和 `CSS` 一起出现。
- [`Three.js` 专题](/articles/threejs/)：三维场景的元素尺寸与像素比，和这里的尺寸概念一脉相承。
