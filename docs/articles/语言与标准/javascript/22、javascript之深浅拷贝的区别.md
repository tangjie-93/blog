---
title: JavaScript 之深浅拷贝的区别
date: '2020-10-19'
updated: '2026-11-21'
type: 技术
tags: javascript
note: "通过引用关系、嵌套对象和数组场景比较深拷贝与浅拷贝，说明常见实现方式及循环引用等边界。"
---
在说拷贝之前需要说一下赋值的问题。

  >**基本类型赋值：** 赋值之后两个变量互不干扰。    
  >**引用类型赋值：** 复制的是指针，两个对象指同一个内存地址，所有互相影响。

## 1、浅拷贝
  有以下两个特点：      

>1、重新在堆中开辟内存，**拷贝前后对象的基本数据类型**互不影响。   
>2、**只拷贝一层**，不能对对象中的子对象进行拷贝,子对象还会互相影响（复制）。

 普通对象可以使用以下方法浅克隆
 ```js
 var objData={
    name:"李明",
    age:40,
    arr:[1,2,3,4]			
}
let obj={...objData}
let obj=Object.assign({},objData)
 ```
普通数组对象可以使用以下方法克隆
```js
let objData=[1,2,[3,4]];
let obj=[...objData];
let obj=Object.assign([],objData);
let obj=[].contac(objData);
let obj=objData.slice();
```
```js
//判断数据类型
function toType (obj) {
    const toString = Object.prototype.toString;
    const type = typeof obj;
    return /^(object|function)/.test(type) ? toString.call(obj).slice(8, -1).toLowerCase() : type;
}
//获取属性
function getOwnProperty (obj) {
    if (obj == null) return [];
    return [
        ...Object.keys(obj), ...Object.getOwnPropertySymbols(obj)
    ]
}
//浅拷贝
function shallowCopy (objData) {
    //类型判断
    const type = toType(objData);
    if (/^(string|number|boolean|null|undefined|symbol|bigint)$/.test(type)) return objData;
    if (/^function$/.test(type)) return () => objData.call(this,...arguments);
    if (/^(date|regexp)$/.test(type)) return new objData.constructor(objData);
    if (/^error$/.test(type)) return new objData.constructor(objData.message);
    //只处理数组、对象
    const keys = getOwnProperty(objData);
    const clone = Array.isArray(objData) ? [] : {};
    let obj = keys.reduce((cur, key) => {
        cur[key] = objData[key];
        return cur
    }, clone);
    return obj;
}
//测试
var person={
    name:"李明",
    age:40,
    arr:[1,2,3,4]			
}
var sCopyData=shallowCopy(person);
sCopyData["name"]="张三";
sCopyData["arr"][0]=23;		
console.log(sCopyData);
console.log(person);
```
输出结果如下：

<figure class="article-diagram" tabindex="0">
<svg viewBox="0 0 760 280" width="100%" role="img" aria-label="浅拷贝示意图：obj1 与 obj2 的 name 是各自独立的基本类型值，arr 仍然指向同一个数组" xmlns="http://www.w3.org/2000/svg">
  <rect x=".5" y=".5" width="759" height="279" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <defs>
    <marker id="ev3-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 z" fill="#7fdcff"/>
    </marker>
  </defs>
  <text x="380" y="30" text-anchor="middle" font-size="13" fill="#7fdcff">修改 obj2.arr[0] = 23 之后</text>
  <rect x="44" y="58" width="216" height="104" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text x="60" y="80" class="article-diagram__mono" font-size="13" fill="#e0eaf7">obj1</text>
  <text x="244" y="80" text-anchor="end" class="article-diagram__mono" font-size="11" fill="#afc1d8">原对象</text>
  <path d="M58 90 H246" stroke="#1d2c42" fill="none"/>
  <text x="60" y="112" class="article-diagram__mono" font-size="11" fill="#afc1d8">name</text>
  <text x="112" y="112" class="article-diagram__mono" font-size="13" fill="#7fdcff">'李明'</text>
  <text x="60" y="140" class="article-diagram__mono" font-size="11" fill="#afc1d8">arr</text>
  <text x="112" y="140" font-size="12" fill="#7fdcff">→ 同一个数组</text>
  <rect x="500" y="58" width="216" height="104" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text x="516" y="80" class="article-diagram__mono" font-size="13" fill="#e0eaf7">obj2</text>
  <text x="700" y="80" text-anchor="end" class="article-diagram__mono" font-size="11" fill="#afc1d8">浅拷贝结果</text>
  <path d="M514 90 H702" stroke="#1d2c42" fill="none"/>
  <text x="516" y="112" class="article-diagram__mono" font-size="11" fill="#afc1d8">name</text>
  <text x="568" y="112" class="article-diagram__mono" font-size="13" fill="#7fdcff">'张三'</text>
  <text x="516" y="140" class="article-diagram__mono" font-size="11" fill="#afc1d8">arr</text>
  <text x="568" y="140" font-size="12" fill="#7fdcff">→ 同一个数组</text>
  <path d="M260 140 C288 140 296 158 304 172" stroke="#7fdcff" fill="none" marker-end="url(#ev3-arrow)"/>
  <path d="M500 140 C472 140 464 158 456 172" stroke="#7fdcff" fill="none" marker-end="url(#ev3-arrow)"/>
  <rect x="290" y="178" width="180" height="56" rx="10" fill="#101f33" stroke="#1d2c42"/>
  <rect class="article-diagram__pulse" x="290" y="178" width="180" height="56" rx="10" fill="none" stroke="#5eead4"/>
  <text x="306" y="202" class="article-diagram__mono" font-size="13" fill="#e0eaf7">[23, 2, 3, 4]</text>
  <text x="306" y="222" font-size="12" fill="#e0eaf7">同一块堆内存</text>
  <text x="380" y="262" text-anchor="middle" class="article-diagram__mono" font-size="13" fill="#5eead4">浅拷贝：引用类型共享</text>
</svg>
</figure>

**分析：** 可以看出修改拷贝后对象的name属性，没有改变原来对象的name属性。改变拷贝后对象的arr属性后，拷贝前对象的arr属性也改变了。这是因为name属性对应的值是你基本数据类型，所以互不影响。而arr对应的属性是数组是引用类型，拷贝前后对象的arr属性指向的还是同一个内存地址。所以互相影响。

## 2、深拷贝

有以下两个特点：
>1.	在堆中开辟空间，**拷贝前后的两个对象互不影响。**
>2.	不止拷贝一层，对对象中的子对象进行递归拷贝。

```js   
function deepCopy(objData,cache=new Set()){
    const type=toType(objData);
    if(!/^(array|object)$/.test(objData)) return shallowCopy(objData);
    //避免自己调用自己出现死循环
    if(cache.has(objData)) return shallowCopy(objData);
    cache.add(objData);
     //只处理数组对象
    const keys=getOwnProperty(objData);
    const clone=Array.isArray(objData)?[]:{};
    let obj=keys.reduce((cur,key)=>{
        // if(objData===objData[key]) {
        //     cur[key]=shallowCopy(objData);
        // };
        cur[key]=deepCopy(objData[key],cache);
        return cur
    },clone);
    return obj;
}
var person={
    name:"李明",
    age:40,
    arr:[1,2,3,4]			
}
var sCopyData=deepCopy(person);
sCopyData["name"]="张三";
sCopyData["arr"][0]=23;		
console.log(sCopyData);
console.log(person);
```
输出结果如下所示。从输出结果可以看出，name属性和arr属性都改变了，但是拷贝前后对象互不影响。

<figure class="article-diagram" tabindex="0">
<svg viewBox="0 0 760 280" width="100%" role="img" aria-label="深拷贝示意图：obj1 与 obj2 各自持有一份独立数组，修改一方不再影响另一方" xmlns="http://www.w3.org/2000/svg">
  <rect x=".5" y=".5" width="759" height="279" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <defs>
    <marker id="ev4-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 z" fill="#7fdcff"/>
    </marker>
  </defs>
  <text x="380" y="30" text-anchor="middle" font-size="13" fill="#7fdcff">修改 obj2.arr[0] = 23 之后</text>
  <rect x="44" y="58" width="216" height="104" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text x="60" y="80" class="article-diagram__mono" font-size="13" fill="#e0eaf7">obj1</text>
  <text x="244" y="80" text-anchor="end" class="article-diagram__mono" font-size="11" fill="#afc1d8">原对象</text>
  <path d="M58 90 H246" stroke="#1d2c42" fill="none"/>
  <text x="60" y="112" class="article-diagram__mono" font-size="11" fill="#afc1d8">name</text>
  <text x="112" y="112" class="article-diagram__mono" font-size="13" fill="#7fdcff">'李明'</text>
  <text x="60" y="140" class="article-diagram__mono" font-size="11" fill="#afc1d8">arr</text>
  <text x="112" y="140" font-size="12" fill="#7fdcff">→ 自己的数组</text>
  <rect x="500" y="58" width="216" height="104" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text x="516" y="80" class="article-diagram__mono" font-size="13" fill="#e0eaf7">obj2</text>
  <text x="700" y="80" text-anchor="end" class="article-diagram__mono" font-size="11" fill="#afc1d8">深拷贝结果</text>
  <path d="M514 90 H702" stroke="#1d2c42" fill="none"/>
  <text x="516" y="112" class="article-diagram__mono" font-size="11" fill="#afc1d8">name</text>
  <text x="568" y="112" class="article-diagram__mono" font-size="13" fill="#7fdcff">'张三'</text>
  <text x="516" y="140" class="article-diagram__mono" font-size="11" fill="#afc1d8">arr</text>
  <text x="568" y="140" font-size="12" fill="#7fdcff">→ 自己的数组</text>
  <path d="M260 140 C218 142 182 156 172 172" stroke="#7fdcff" fill="none" marker-end="url(#ev4-arrow)"/>
  <path d="M500 140 C542 142 578 156 588 172" stroke="#7fdcff" fill="none" marker-end="url(#ev4-arrow)"/>
  <rect x="76" y="178" width="190" height="56" rx="10" fill="#101f33" stroke="#1d2c42"/>
  <rect class="article-diagram__pulse" x="76" y="178" width="190" height="56" rx="10" fill="none" stroke="#5eead4"/>
  <text x="92" y="202" class="article-diagram__mono" font-size="13" fill="#e0eaf7">[1, 2, 3, 4]</text>
  <text x="92" y="222" font-size="12" fill="#e0eaf7">obj1 独占一份</text>
  <rect x="494" y="178" width="190" height="56" rx="10" fill="#101f33" stroke="#1d2c42"/>
  <rect class="article-diagram__pulse" x="494" y="178" width="190" height="56" rx="10" fill="none" stroke="#5eead4"/>
  <text x="510" y="202" class="article-diagram__mono" font-size="13" fill="#e0eaf7">[23, 2, 3, 4]</text>
  <text x="510" y="222" font-size="12" fill="#e0eaf7">obj2 独占一份</text>
  <rect x="320" y="186" width="120" height="40" rx="20" fill="#0f1a2b" stroke="#1d2c42"/>
  <rect class="article-diagram__pulse" x="320" y="186" width="120" height="40" rx="20" fill="none" stroke="#fbbf24"/>
  <text x="380" y="211" text-anchor="middle" font-size="12" fill="#fbbf24">无共享引用</text>
  <text x="380" y="262" text-anchor="middle" class="article-diagram__mono" font-size="13" fill="#5eead4">深拷贝：引用类型各自独立</text>
</svg>
</figure>

<img alt="深拷贝" src="../../../images/js/深拷贝.png" width="472" height="264" decoding="async">

## 3、对象合并
```js
function  isPlainObject(obj) {
	let proto, Ctor;
    const class2type = {};
	const toString = class2type.toString;
	const hasOwn = class2type.hasOwnProperty;
	const fnToString = hasOwn.toString;
	const ObjectFunctionString = fnToString.call(Object);
    // Detect obvious negatives
    // Use toString instead of jQuery.type to catch host objects
    if (!obj || toString.call(obj) !== "[object Object]") {
        return false;
    }
    proto = getProto(obj);
    // Objects with no prototype (e.g., `Object.create( null )`) are plain
    if (!proto) {
        return true;
    }
    // Objects with prototype are plain iff they were constructed by a global Object function
    Ctor = hasOwn.call(proto, "constructor") && proto.constructor;
    return typeof Ctor === "function" && fnToString.call(Ctor) === ObjectFunctionString;
},
function merge(obj1,obj2){
    const isPlain1=isPlainObject(obj1);
    const isPlain2=isPlainObject(obj2);
    if(!isPlain1) return obj2;
    if(!isPlain2) return obj1;
    const keys=getOwnProperty(obj2);
    keys.forEach(key=>{
        obj1[key]=merge(obj1[key],obj2[key])
    });
    return obj1;
}
```