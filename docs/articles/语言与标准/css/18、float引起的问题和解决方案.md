---
title: float 引起的问题和解决方案
date: '2020-01-14'
updated: '2026-11-21'
type: 技术
tags: css
note: "解释浮动导致父元素高度塌陷、文本环绕和布局错位的原因，并整理清除浮动与替代布局的解决方案。"
---

## 1、浮动的布局特性

**float**:定义元素在哪个方向浮动。**浮动元素会生成一个块级框**，而不论它本身是何种元素。浮动的元素可以向左或向右移动，直到他的**外边缘碰到包含框或另一个浮动框的边框**为止。由于浮动框不在文档的普通流中，所以文档普通流的块级元素表现得就像浮动元素不存在一样。**但是块级元素中的文本内容会漂浮到移动元素的正下面。**  

## 2、引起的问题：父元素高度塌陷

>1、父元素的高度无法被撑开，影响与父元素同级的元素。     

>2、与浮动元素同级的非浮动行内元素会跟随其后。 

>3、若非第一个元素浮动，则该元素之前的元素也需要浮动，否则会影响页面显示的结构。

## 3、清除浮动的解决方案

### 3.1 额外标签法

>1、额外标签法。在浮动元素后面添加一个额外标签，并设置样式(`style="clear:both;"`)。（使元素两边都没有浮动元素）可以解决问题2、3。（缺点：不过这个办法会增加额外的标签使`HTML`结构看起来不够简洁。）

```css
#test1{
    float: left;
    width: 100px;
    height: 100px;
    background: red;
}
<div id="test1"></div>
<div style="clear:both;"></div>
<span>我是span元素</span>
```

效果如下所示：（span）行内标签将另起一行

<figure style="margin:22px 0">
<svg viewBox="0 0 760 280" width="100%" role="img" aria-label="float 与 clear:both 后的布局对比：块级 div 独占一行，行内 span 在清除浮动后另起一行" xmlns="http://www.w3.org/2000/svg">
  <style>
    .ev1-flow { stroke-dasharray: 6 6; animation: ev1-flow 3.2s linear infinite; }
    @keyframes ev1-flow { to { stroke-dashoffset: -24; } }
    .ev1-pulse { animation: ev1-pulse 2.4s ease-in-out infinite; }
    @keyframes ev1-pulse { 0%,100% { opacity:.45 } 50% { opacity:1 } }
    @media (prefers-reduced-motion: reduce) { .ev1-flow, .ev1-pulse { animation: none; } }
    .ev1-t { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#d7e3f4 }
    .ev1-s { font: 11px ui-monospace, "SF Mono", Menlo, monospace; fill:#8fa3bf }
    .ev1-cn { font: 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; fill:#a9b8cd }
  </style>
  <defs>
    <marker id="ev1-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 Z" fill="#7fdcff"/>
    </marker>
  </defs>
  <rect x=".5" y=".5" width="759" height="279" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <text x="32" y="36" class="ev1-cn">float + clear:both 之后的布局对比</text>
  <rect x="28" y="54" width="336" height="152" rx="12" fill="#0f1626" stroke="#1d2c42"/>
  <text x="44" y="80" class="ev1-cn">父容器（块级）：div 独占一行</text>
  <rect x="44" y="96" width="64" height="64" rx="6" fill="#152238" stroke="#7fdcff"/>
  <text x="76" y="132" class="ev1-t" text-anchor="middle" fill="#7fdcff">div</text>
  <text x="120" y="124" class="ev1-s">#test1 浮动 100×100</text>
  <text x="120" y="142" class="ev1-s">块级框独占整行</text>
  <rect x="44" y="172" width="292" height="22" rx="4" fill="#5eead4" fill-opacity=".12" stroke="#5eead4" stroke-opacity=".45"/>
  <text x="58" y="187" class="ev1-cn">块级元素占满一整行</text>
  <rect x="396" y="54" width="336" height="152" rx="12" fill="#0f1626" stroke="#1d2c42"/>
  <text x="412" y="80" class="ev1-cn">行内元素（span）：同一行并排</text>
  <rect x="412" y="96" width="84" height="26" rx="4" fill="#152238" stroke="#8fa3bf"/>
  <text x="454" y="114" class="ev1-s" text-anchor="middle">span</text>
  <rect x="506" y="96" width="84" height="26" rx="4" fill="#152238" stroke="#8fa3bf"/>
  <text x="548" y="114" class="ev1-s" text-anchor="middle">span</text>
  <path d="M470 124 C470 142 452 142 446 154" class="ev1-flow" fill="none" stroke="#7fdcff" stroke-width="1.6" marker-end="url(#ev1-arrow)"/>
  <rect x="412" y="158" width="104" height="26" rx="4" fill="#152238" stroke="#fbbf24"/>
  <text x="464" y="176" class="ev1-s" text-anchor="middle" fill="#fbbf24">另起一行</text>
  <text x="528" y="176" class="ev1-cn">clear:both 清除浮动后</text>
  <text x="32" y="238" class="ev1-cn">浮动元素脱离文档流，父容器高度塌陷；</text>
  <text x="32" y="260" class="ev1-cn">clear:both 之后行内 span 另起一行，不再跟随浮动元素。</text>
</svg>
</figure>

### 3.2 使用 `after` 伪类

> 2、使用`after`伪类,给父元素添加`after`伪类。**该方法只适用于非IE浏览器**，可以解决问题1。该方法中必须为需要清除浮动元素的**伪对象中设置height:0**，否则该元素会比实际高出若干像素（高出来的高度刚好是一行文本的高度）；

```css
#test1{
    float: left;
    width: 100px;
    height: 100px;
    background: red;
}
#parent:after {
    content: ".";
    height: 0;
    visibility: hidden;
    display: block;
    clear: both;
}
#test2{
    width: 100px;
    height: 100px;
    background: blue;
}
<div id="parent">
    <div id="test1"></div>
</div>	
<span>我是span标签</span>
<div id="test2">我是块级元素</div>
```

**不给父元素添加after伪类时的效果如下所示：行内元素（span）紧挨着浮动元素、块级元素位于浮动元素之下。**
<img src="../../../images/css/float.png" alt="暂无图片" width="1400" height="531" decoding="async">

<!-- ![](https://user-gold-cdn.xitu.io/2019/4/7/169f837603d405e5?w=1916&h=727&f=png&s=96304) -->

**给父元素添加after伪类时的效果如下所示：父元素同级的元素（span div#test2）将都另起一行。**
<img src="../../../images/css/float-after.png" alt="暂无图片" width="1400" height="538" loading="lazy" decoding="async">
<!-- ![](https://user-gold-cdn.xitu.io/2019/4/7/169f83160d7eb2b5?w=1889&h=726&f=png&s=96500) -->

### 3.3 浮动外部元素

> 3、浮动外部元素。 
```css
#test1{
    float: left;
    width: 100px;
    height: 100px;
    background: red;
}
span{
    float:right
}
#test2{
    width: 100px;
    height: 100px;
    background: blue;
    float:left;
}
<div id="parent">
    <div id="test1"></div>
</div>	
<span>我是span标签</span>
<div id="test2">我是块级元素</div>
```   
<img src="../../../images/css/float-4.png" alt="暂无图片" width="1400" height="122" loading="lazy" decoding="async">

### 3.4 设置父元素的 `overflow`

> 4、给包含浮动元素的父标签添加`css`属性 `overflow:auto/hidden; zoom:1; zoom:1`用于兼容IE6。

```css
#test1{
    float: left;
    width: 100px;
    height: 100px;
    background: red;
}
#parent {
    overflow: hidden;
    zoom: 1;
}
#test2{
    width: 100px;
    height: 100px;
    background: blue;
}
<div id="parent">
    <div id="test1"></div>
</div>	
<span>我是span标签</span>
<div id="test2">我是块级元素</div>
```

**效果如下所示：父元素同级的元素（span div#test2）将都另起一行。**
<img alt="float overflow" src="../../../images/css/float-overflow.png" width="1400" height="492" loading="lazy" decoding="async">
<!-- ![](https://user-gold-cdn.xitu.io/2019/4/7/169f839ef647d6dd?w=1912&h=672&f=png&s=93624) -->
