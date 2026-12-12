---
title: 15、javascript之初始化构造函数时new所起的作用
date: '2020-01-14'
updated: '2026-11-21'
type: 技术
tags: javascript
note: "分解 `new` 执行时的对象创建、原型关联、构造函数调用和返回值判断，理解它与普通函数调用的区别。"
---
<ul>
    <li><a href="#new">new关键字的作用</a></li>
    <li><a href="#useNew">调用构造函数使用new关键字的情况</a></li>
    <li><a href="#noNew">调用构造函数不使用new关键字的情况</a></li>
    <li><a href="#return">调用构造函数时，在内部有retun语句的情况</a></li>
</ul>

先看一下如下实例代码
```javascript
function Person(name,age){
    this.name=name;
    this.age=age;
}
Person.prototype.say=function(){
    console.log("姓名："+this.name+"，年龄："+this.age);				
}
var p1=new Person("黎明",30);
console.log(p1.name);//黎明
p1.say();//姓名：黎明，年龄：30
```

## 1、<span id="new">1、new在这个过程中执行了以下三个步骤</span>

> 1、创建一个空对象；  

> 2、然后让这个空对象的__proto__指向函数的原型prototype，继承了该函数的原型。   

> 3、调用call方法，将这个空对象对象作为函数的this传进去，并且最后隐式的返回这个空对象 。

## 2、<span id="useNew">2、调用构造函数使用new关键字的情况</span>

`var p1=new Person("黎明",30)`这句代码的内部代码执行如下： 

```js
//new的实际执行过程如下
function _New(Ctor,...args){
    // 方法 1
    // var obj  = {};//创建一个空对象 
    // obj.__proto__ = Ctor.prototype;   
    //方法2 
    var obj=Object.create(Ctor.prototype);
    var res=Ctor.call(obj,...args);
    if(/^(object|function)$/.test(typeof res)) return res;
    return obj;
}
new Person("黎明",30)=>_New(Person,"黎明",30)

```
**分析：** 所以new在这个过程中的作用是,使p1继承了Person的name和age属性，使p1的原型指向了Person的原型，使得p1拥有了Person的全部实例属性和原型对象，因此p1具有了name和age属性以及say方法。`new Person("黎明",30)`返回的是如下所示的对象。

<figure style="margin:22px 0">
<svg viewBox="0 0 760 300" width="100%" role="img" aria-label="原型链示意：p1 的 __proto__ 指向 Person.prototype，再指向 Object.prototype，最终到 null" xmlns="http://www.w3.org/2000/svg">
  <style>
    .ev5-flow { stroke-dasharray: 6 6; animation: ev5-flow 3.2s linear infinite; }
    @keyframes ev5-flow { to { stroke-dashoffset: -24; } }
    .ev5-pulse { animation: ev5-pulse 2.4s ease-in-out infinite; }
    @keyframes ev5-pulse { 0%,100% { opacity:.45 } 50% { opacity:1 } }
    @media (prefers-reduced-motion: reduce) { .ev5-flow, .ev5-pulse { animation: none; } }
    .ev5-t { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#d7e3f4 }
    .ev5-s { font: 11px ui-monospace, "SF Mono", Menlo, monospace; fill:#8fa3bf }
    .ev5-cn { font: 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; fill:#a9b8cd }
    .ev5-cy { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#7fdcff }
    .ev5-tl { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#5eead4 }
    .ev5-am { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#fbbf24 }
  </style>
  <rect x=".5" y=".5" width="759" height="299" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <defs>
    <marker id="ev5-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 z" fill="#7fdcff"/>
    </marker>
  </defs>
  <text class="ev5-cn" x="24" y="24">new Person("黎明", 30) 的四步与 p1 的原型链</text>
  <rect x="40" y="44" width="158" height="36" rx="8" fill="#101c2c" stroke="#1d2c42"/>
  <text class="ev5-cn" x="119" y="67" text-anchor="middle">① 创建空对象</text>
  <rect x="214" y="44" width="158" height="36" rx="8" fill="#101c2c" stroke="#1d2c42"/>
  <text class="ev5-cn" x="293" y="67" text-anchor="middle">② 绑定原型</text>
  <rect x="388" y="44" width="158" height="36" rx="8" fill="#101c2c" stroke="#1d2c42"/>
  <text class="ev5-cn" x="467" y="67" text-anchor="middle">③ 执行构造函数</text>
  <rect x="562" y="44" width="158" height="36" rx="8" fill="#101c2c" stroke="#1d2c42"/>
  <text class="ev5-cn" x="641" y="67" text-anchor="middle">④ 返回对象</text>
  <rect x="56" y="104" width="140" height="80" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text class="ev5-cy" x="70" y="130">p1</text>
  <text class="ev5-s" x="70" y="154">name: '黎明'</text>
  <text class="ev5-s" x="70" y="174">age: 30</text>
  <rect x="222" y="104" width="170" height="80" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text class="ev5-tl" x="236" y="130">Person.prototype</text>
  <text class="ev5-s" x="236" y="154">say()</text>
  <text class="ev5-s" x="236" y="174">constructor</text>
  <rect x="418" y="104" width="170" height="80" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text class="ev5-t" x="432" y="130">Object.prototype</text>
  <text class="ev5-s" x="432" y="154">toString()</text>
  <text class="ev5-s" x="432" y="174">hasOwnProperty()</text>
  <rect x="614" y="104" width="90" height="80" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text class="ev5-am" x="659" y="150" text-anchor="middle">null</text>
  <path class="ev5-flow" d="M196 144 H218" stroke="#7fdcff" stroke-width="1.5" fill="none" marker-end="url(#ev5-arrow)"/>
  <path class="ev5-flow" d="M392 144 H414" stroke="#7fdcff" stroke-width="1.5" fill="none" marker-end="url(#ev5-arrow)"/>
  <path d="M588 144 H610" stroke="#7fdcff" stroke-width="1.5" fill="none" marker-end="url(#ev5-arrow)"/>
  <rect class="ev5-pulse" x="222" y="104" width="170" height="80" rx="10" fill="none" stroke="#5eead4"/>
  <text class="ev5-cn" x="126" y="204" text-anchor="middle">实例对象</text>
  <text class="ev5-cn" x="307" y="204" text-anchor="middle">构造函数的 prototype</text>
  <text class="ev5-cn" x="503" y="204" text-anchor="middle">原型链顶层</text>
  <text class="ev5-cn" x="659" y="204" text-anchor="middle">链条终点</text>
  <text class="ev5-cn" x="380" y="232" text-anchor="middle">箭头为 __proto__ 指向，属性查找沿原型链向上</text>
  <text class="ev5-cn" x="380" y="258" text-anchor="middle">查找 p1.say：自身没有 → 命中 Person.prototype.say</text>
</svg>
</figure>

## 3、<span id="noNew">3、调用构造函数不使用new关键字的情况</span>

```javascript	
var p2=Person("李明",24);
console.log(p2.name);//Cannot read property 'age' of undefined
```
**分析：** 此时相当于只是调用了`Person("李明"，24)`的这样一个普通方法,并不是调用Person构造函数创建一个新的实例对象，并且该方法没有返回值，所以调用Person("李明",24)返回的是默认值`undefined`。因此P2也没有name和age属性。

```javascript
var p2=Person("李明",24)
p1.say.call(p2);//"姓名：李明，年龄：24
```
为什么这句代码会有输出呢？原因如下    
>1、var p2=Person("李明",24);在Person构造方法中的this表示的是window,所以就有；

```javascript    
window.name="李明";
window.age=24;
```
>2、p1.say.call(p2)中的p2表示是调用Person("李明",24)构造函数后的返回值，但是该构造函数没有返回值，因此p2=undefined，根据call方法的定义，所以在say()方法中的this表示window。

## 4、<span id="return">4、调用构造函数时，在内部有retun语句的情况</span>

```javascript	 
function Person(name,age){
	this.name=name;
	this.age=age;
	return name;//忽略返回值
}
var p1=new Person("黎明"，23)；
console.log(p1);//{name: "黎明",age:23}
function Person(name,age){
	this.name=name;
	this.age=age;
	return {};
}
var p1=new Person("黎明"，23)；
console.log(p1);//{}
```
**原因分析：** 构造函数不需要显示的返回值。使用new来创建对象(调用构造函数)时，**如果return返回的是非对象(数字、字符串、布尔类型等)会忽略返回值，返回默认值；如果return的是对象，则返回该对象**(注：若`return null`也会忽略返回值）。