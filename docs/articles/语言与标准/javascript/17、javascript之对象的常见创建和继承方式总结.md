---
title: 对象的常见创建和继承方式
date: '2020-01-14'
updated: '2026-11-21'
type: 技术
tags: javascript
note: 主要是经常被问到这些知识点，而自己总是不能回答的很全面，所以在这里做一个总结，以便自己以后忘记的时候可以很好的复习。参考来源主要是 **<<javascript高级程序设计>>**
---
​		
​		主要是经常被问到这些知识点，而自己总是不能回答的很全面，所以在这里做一个总结，以便自己以后忘记的时候可以很好的复习。参考来源主要是 **<<javascript高级程序设计>>**
<img src="../../../images/js/js对象的创建和继承.png" alt="js对象的创建和继承" width="1400" height="3038" decoding="async">

## 一、创建对象的几种方式

### 1、工厂模式

&#8195;&#8195;工厂模式虽然解决了创建多个相似对象的问题，**但是没有解决对象识别的问题**（即不知道一个对象的类型，不是new出来的）。

```js
function Person(name,age){
    let o=new Object();
    o.name=name;
    o.age=age;
    o.sayName=function(){
        console.log(this.name);
    }
    return o;
}
let p=Person("张三",23);
```

### 2、构造函数模式

与工厂模式的不同在于：

+ 1、没有显示的创建对象；
+ 2、直接将属性和方法添加到this对象上；
+ 3、没有return语句。   
```js
function Person(name,age){
    this.name=name;
    this.age=age;
    this.sayName=function(){
        console.log(this.name);
    }
}
let p=new Person("黎明",24);
let p2=new Person("张三",30);
```

&#8195;&#8195;关于new的作用可以参考我以前写的一篇关于[new](https://juejin.im/post/5ca72eef6fb9a05e233c937e)的作用的文章。构造函数虽然很好的解决了对象识别(知道实例对象所属类)的问题，但是它的**缺点在于每个实例都会创建一遍类中的方法**。    
**构造函数模式改进版**

```js
function Person(name,age){
    this.name=name;
    this.age=age;
    this.sayName=sayName
}
function sayName(){
    conaole.log(this.name);
}
```
&#8195;&#8195;使所有实例对象共享sayName这个全局方法，只需要创建一次就够了。但是它的**问题在于该方法只能被某个对象调用，同时如果对象需要很多方法，那么就需要定义很多个这样的全局方法**。

### 3、原型模式

&#8195;&#8195;`prototype`是通过调用构造函数而创建的那个实例对象的原型对象。该对象包含所有实例共享的属性和方法。

```js
//原型模式1
function Person(){}
Person.prototype.name="黎明";
Person.prototype.age=26;
Person.prototype.sayName=function(){
    console.log(this.name);
};
//原型模式2-以对象字面量的形式重写原型对象
function Person(){
}
Person.prototype={
    constructor:Person,
    name:"黎明";
    age:26;
    sayName:function(){
        console.log(this.name);
    };
}
```
**注意：**  
+ 1、原型模式2这种方式如果不指定constructor属性，constructor将默认指向`Object`对象。
+ 2、这种方式相当于重写了原型对象，会切断构造函数与最初原型之间的联系。（**切记实例对象中的`__proto__`指针指向的是构造函数的`prototype`，而不是构造函数本身**）

原型模式的缺点在于：
+ 1、它省略了为构造函数传递初始化参数，所以**所有实例在默认情况下都具有相同的属性值。**
+ 2、原型模式的属性都是共享的，会引发数据安全问题。

### 4、组合模式

&#8195;&#8195;使用构造函数和原型模式的组合模式，使我们在创建对象的最常见模式，是用来定义对象的一种默认模式。构造函数用于定义实例属性，原型模式用于定义方法和共享的属性。**优点在于：** 每个实例都有一份属于自己的实例属性，同时还共享着某些属性和方法，最大限度的节省了内存；同时还能向构造函数传递属于自己的参数。    

```js
function Person(name,age){
    this.name=name;
    this.age=age;
    this.frineds=['sd',"df"];
}
Person.prototype={
    Constructor:Person,
    sayName:function(){
        console.log(this.name);
    }
}
```

### 5、动态原型模式

&#8195;&#8195;把所有信息都封装在构造函数中，在构造函数里初始化原型（通过判断某个应该存在的方法是否存在，来决定是否初始化原型）。具有同时使用构造函数和原型的优点。

```js
function Person(name,age){
    this.name=name;
    this.age=age;
    if(typeof this.sayName !="function"){
        Person.prototype.sayName=function(){
            console.log(this.name);
        }
    }
}
```

### 6、寄生构造函数模式

&#8195;&#8195;该模式的基本思想创建一个函数来封装创建对象的代码，然后再返回创建的对象。该模式实际上就是工厂模式，只不过在实例化对象时又是用的new。 

```js
function Person(name,age){
    let o=new Object();
    o.name=name;
    o.age=age;
    o.sayName=function(){
        console.log(this.name);
    }
    return o;
}
Person.prototype.sayHello=function(){
    console.log("hello");
}
let p=new Person("张三",23);//寄生构造函数模式
let p2=Person("张三",23);//工厂模式
console.log(p instanceof Person);//false
console.log(p2 instanceof Person);//false
p.sayHello();//p.sayHello is not a function
p2.sayHello();
```
注意：
+ 1、返回的对象和构造函数或者说与构造函数的原型属性之间没有关系。不能使用instanceof来判断类型。
+ **2、构造函数在不返回值的情况下，默认会返回新对象实例，而通过在构造函数的末尾添加一个return语句，会重写调用构造函数时返回的值。**

### 7、稳妥构造函数模式

&#8195;&#8195;**稳妥对象**指的是没有公共属性，且其方法也不引用this的对象。稳妥对象适合用在一些禁用this和new的环境以及防止数据被其他应用程序改动的环境。使用稳妥构造函数模式创建的对象与构造函数也没有什么关系。稳妥构造函数模式与寄生构造函数模式的区别在于：
+ 1、创建的对象中的实例方法不使用this。

+ 2、不使用new操作符调用构造函数.

```js
    function Person(name,age){
        let obj=new Object();
        obj.sayName=function(){
            console.log(name);
        };
        return obj
    }
    let p=Person("张三",23);
```

&#8195;&#8195;这种模式只能通过在构造函数中添加实例方法来访问传到构造函数中的原始数据。

## 二、继承

### 1、原型链继承

&#8195;&#8195;原型链的基本实现就是让原型对象指向另一个对象的实例。原型链继承的基本思想就是利用原型让一个引用类型继承另一个引用类型的属性和方法。**原型链继承的本质是重写原型对象。**

```js
function SuperType(){
    this.property=true;
};
SuperType.prototype.getSuperValue=function(){
    return this.property;
};
function SubType(){
    this.subproperty=false;
}
//继承SuperType所有属性（包括实例属性和原型属性）
SubType.prototype=new SuperType();//原型链继承
SubType.prototype.getSubValue=function(){
    return this.subproperty;
};

let instance=new SubTYype();
console.log(instance.getSuperValue);//true
console.log(instance);
```
<img src="../../../images/js/原型链继承.png" alt="原型链继承" width="406" height="222" loading="lazy" decoding="async">
<!-- <img src="https://user-gold-cdn.xitu.io/2019/6/21/16b7ac0533987a7c?w=406&h=222&f=png&s=21116" alt="16b7ac0533987a7c"> -->

&#8195;&#8195;从上面的图片可以看出，instance具有了subproperty的实例属性，getSubValue和property以及getSuperValue的原型属性(即instance的`__proto__`指向SuperType的原型对象，SuperType的`__proto__`又指向SuperType的原型对象)。并且它的constructor目前指向的是SuperType。
注意：
+ 1、instance是SubType、SuperType和`Object`的实例。使用instanceof来判断都会得到true。
+ 2、**子类型在需要覆盖超类中的某个方法时或者说添加超类中不存在的某个方法时，给原型添加的代码一定要放在替换原型(`SubType.prototype`=new SuperType())的语句之后。**
+ 3、通过原型链是实现继承后，不能使用对象字面量创建原型方法，这样会重写原型链。会导致(`SubType.prototype`=new SuperType())无效。

 **原型链继承的问题：**
 + 1、原型链中的引用类型的原型属性会被所有实例共享。
 + 2、在创建子类型的实例时,不能向超类的构造函数传递参数。

### 2、借用构造函数模式

&#8195;&#8195;基本思想是在子类型构造函数的内部调用超类构造函数(也称为伪造继承和经典继承)。优点在于**该模式可以在子类构造函数中向超类构造函数传递参数**。它的缺点在于——**方法都在构造函数内定义，函数复用无从谈起。**

```js
function SuperType(name){
    this.colors=["red","blue"];
    this.name=name;
}
function SubType(name){
    //继承SuperType的实例属性和方法，本质上是改变超类中this的指向
    SuperType.call(this,name);
}
let instance=new SubType("black");
console.log(instance.colors);// ["red", "blue"]
console.log(instance.name);// black
```

### 3、组合继承

&#8195;&#8195;是原型链和借用构造函数模式的组合。也称为`伪经典继承`。基本思想是通过原型链实现对原型属性和方法的继承，通过构造函数来实现对实例属性的继承。是最常用的继承模式，不足之处在于调用了两次超类,对超类的实例属性继承了两次。
```js
function SuperType(name){
    this.colors=["red","blue"];
    this.name=name;
}
function SubType(name){
    //继承SuperType;
    SuperType.call(this,name);
}
SubType.prototype=new SuperType();
SubType.prototype.constructor=SubType;
```

### 4、原型式继承

&#8195;&#8195;基本思想新建一个对象,然后新建一个函数,将该对象作为参数传入函数,在该函数中新建一个构造函数,并将该对象赋值给该构造函数的原型对象，最后返回该构造函数的实例对象。

&#8195;&#8195;该方法的规范式写法就是**`Object`.create(obj,propObj)**,第一个参数为作为新对象原型的对象；第二个对象为给新对象添加额外属性的对象。**该模式其实就是创建一个对象来作为其他构造函数的原型对象，然后创建一个函数来返回该构造函数的实例对象。** 该模式的缺点就是原型属性会被所有实例对象共享。

```js
function object(o){
    function F(){};
    F.prototype=o;
    return new F();
}
let person={
    name:"nicholas",
    friends:["james","jordan"]
}
let p=object(person);
let p2=object(person);
p.friends.push("kiddy");
console.log(p.friends);// ["james", "jordan", "kiddy"]
console.log(p2.friends);// ["james", "jordan", "kiddy"]

let p3=Object.create(person,{
    name:{
        age:"james"
    }
})
console.log(p3);
```

<figure style="margin:22px 0">
<svg viewBox="0 0 760 300" width="100%" role="img" aria-label="Object.create 创建 p3 的结果示意：p3 的自有属性来自描述符，原型指向 person，右侧为控制台输出" xmlns="http://www.w3.org/2000/svg">
  <style>
    .ev6-pulse { animation: ev6-pulse 2.4s ease-in-out infinite; }
    @keyframes ev6-pulse { 0%,100% { opacity:.45 } 50% { opacity:1 } }
    @media (prefers-reduced-motion: reduce) { .ev6-pulse { animation: none; } }
    .ev6-t { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#d7e3f4 }
    .ev6-s { font: 11px ui-monospace, "SF Mono", Menlo, monospace; fill:#8fa3bf }
    .ev6-cn { font: 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; fill:#a9b8cd }
    .ev6-cy { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#7fdcff }
    .ev6-tl { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#5eead4 }
  </style>
  <rect x=".5" y=".5" width="759" height="299" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <defs>
    <marker id="ev6-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 z" fill="#7fdcff"/>
    </marker>
  </defs>
  <text class="ev6-cn" x="380" y="28" text-anchor="middle">Object.create 生成 p3：自有属性来自描述符，原型指向 person</text>
  <rect x="28" y="54" width="200" height="116" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text class="ev6-cy" x="42" y="78">Object.create</text>
  <path d="M40 88 H216" stroke="#1d2c42" fill="none"/>
  <text class="ev6-s" x="42" y="110">person</text>
  <text class="ev6-s" x="42" y="128">name: { age }</text>
  <text class="ev6-cn" x="42" y="150">→ 返回实例</text>
  <path d="M228 108 H262" stroke="#7fdcff" stroke-width="1.5" fill="none" marker-end="url(#ev6-arrow)"/>
  <rect x="272" y="54" width="190" height="116" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <rect class="ev6-pulse" x="272" y="54" width="190" height="116" rx="10" fill="none" stroke="#5eead4"/>
  <text class="ev6-tl" x="286" y="78">p3</text>
  <path d="M284 88 H450" stroke="#1d2c42" fill="none"/>
  <text class="ev6-s" x="286" y="110">name: { age: … }</text>
  <text class="ev6-cy" x="286" y="132">__proto__ → person</text>
  <text class="ev6-cn" x="286" y="154">自有属性只有 name</text>
  <path d="M367 170 V188" stroke="#7fdcff" stroke-width="1.5" fill="none" marker-end="url(#ev6-arrow)"/>
  <rect x="272" y="192" width="190" height="68" rx="10" fill="#101f33" stroke="#1d2c42"/>
  <text class="ev6-cn" x="286" y="212">person（原型对象）</text>
  <text class="ev6-s" x="286" y="234">name: 'nicholas'</text>
  <text class="ev6-s" x="286" y="254">friends: Array(3)</text>
  <rect x="492" y="54" width="240" height="172" rx="10" fill="#0d1726" stroke="#1d2c42"/>
  <path d="M492 80 H732" stroke="#1d2c42" fill="none"/>
  <circle cx="508" cy="68" r="3.5" fill="#ff5f57" opacity=".85"/>
  <circle cx="522" cy="68" r="3.5" fill="#febc2e" opacity=".85"/>
  <circle cx="536" cy="68" r="3.5" fill="#28c840" opacity=".85"/>
  <text class="ev6-s" x="506" y="100">&gt; console.log(p3)</text>
  <text class="ev6-s" x="506" y="122">{ name: { … } }</text>
  <text class="ev6-s" x="506" y="144">&#160;&#160;name: { age: 'james' }</text>
  <text class="ev6-s" x="506" y="166">&#160;&#160;[[Prototype]]: Object</text>
  <text class="ev6-s" x="506" y="188">&#160;&#160;&#160;&#160;name: 'nicholas'</text>
  <text class="ev6-s" x="506" y="210">&#160;&#160;&#160;&#160;friends: Array(3)</text>
  <text class="ev6-cn" x="380" y="286" text-anchor="middle">p3 的自有属性由描述符定义，name / friends 通过 __proto__ 来自 person</text>
</svg>
</figure>
        

### 5、寄生式继承

&#8195;&#8195;寄生式继承的基本思路跟寄生构造函数和工厂模式类似，即创建一个仅用于封装过程的函数，该函数在内部以某种方式来增强对象。**继承式继承实际是在原型式继承的基础上多包装了一层函数。其实就是对`Object`.create()的原理的实现。**

```js
function object(o){
    function F(){};
    F.prototype=o;
    return new F();
}
function createAnother(o){
    let clone=object(o);
    //添加实例属性
    clone.sayHi=function(){
        console.log("hi");
    }
    return clone;
}
let person={
    name:"nicholas",
    friends:["james","jordan"]
}
let p=createAnother(person);
let p2=Object.create(person,{sayHi:{
    value:function(){
        console.log("hi");
    }
}});
console.log(p);
console.log(p2);
```
从下面的图片中可以看出p和p2的输出是完全一样的。

<figure style="margin:22px 0">
<svg viewBox="0 0 760 260" width="100%" role="img" aria-label="对比示意：p 与 p2 的自有属性都是 sayHi，原型都是 person，控制台输出一致" xmlns="http://www.w3.org/2000/svg">
  <style>
    .ev7-pulse { animation: ev7-pulse 2.4s ease-in-out infinite; }
    @keyframes ev7-pulse { 0%,100% { opacity:.45 } 50% { opacity:1 } }
    @media (prefers-reduced-motion: reduce) { .ev7-pulse { animation: none; } }
    .ev7-t { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#d7e3f4 }
    .ev7-s { font: 11px ui-monospace, "SF Mono", Menlo, monospace; fill:#8fa3bf }
    .ev7-cn { font: 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; fill:#a9b8cd }
    .ev7-cy { font: 13px ui-monospace, "SF Mono", Menlo, monospace; fill:#7fdcff }
    .ev7-k { font: 12px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif; fill:#fbbf24 }
    .ev7-eq { font: 26px ui-monospace, "SF Mono", Menlo, monospace; fill:#fbbf24 }
  </style>
  <rect x=".5" y=".5" width="759" height="259" rx="14" fill="#0a111d" stroke="#1d2c42"/>
  <defs>
    <marker id="ev7-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M0 0 L10 5 L0 10 z" fill="#7fdcff"/>
    </marker>
  </defs>
  <text class="ev7-cn" x="380" y="28" text-anchor="middle">p 与 p2 的 console 输出结构完全一致</text>
  <rect x="44" y="54" width="240" height="140" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text class="ev7-cy" x="60" y="78">p</text>
  <text class="ev7-s" x="268" y="78" text-anchor="end">createAnother(person)</text>
  <path d="M56 88 H272" stroke="#1d2c42" fill="none"/>
  <text class="ev7-t" x="60" y="110">sayHi: ƒ</text>
  <text class="ev7-cy" x="60" y="132">__proto__: person</text>
  <text class="ev7-s" x="60" y="154">name: 'nicholas'</text>
  <text class="ev7-s" x="60" y="176">friends: Array(3)</text>
  <rect x="476" y="54" width="240" height="140" rx="10" fill="#0f1a2b" stroke="#1d2c42"/>
  <text class="ev7-cy" x="492" y="78">p2</text>
  <text class="ev7-s" x="700" y="78" text-anchor="end">Object.create(person, …)</text>
  <path d="M488 88 H704" stroke="#1d2c42" fill="none"/>
  <text class="ev7-t" x="492" y="110">sayHi: ƒ</text>
  <text class="ev7-cy" x="492" y="132">__proto__: person</text>
  <text class="ev7-s" x="492" y="154">name: 'nicholas'</text>
  <text class="ev7-s" x="492" y="176">friends: Array(3)</text>
  <path d="M284 124 H318" stroke="#7fdcff" stroke-width="1.5" fill="none" marker-end="url(#ev7-arrow)"/>
  <path d="M476 124 H442" stroke="#7fdcff" stroke-width="1.5" fill="none" marker-end="url(#ev7-arrow)"/>
  <rect x="326" y="94" width="108" height="52" rx="26" fill="#0f1a2b" stroke="#1d2c42"/>
  <rect class="ev7-pulse" x="326" y="94" width="108" height="52" rx="26" fill="none" stroke="#fbbf24"/>
  <text class="ev7-eq" x="380" y="133" text-anchor="middle">≡</text>
  <text class="ev7-k" x="380" y="170" text-anchor="middle">输出一致</text>
  <text class="ev7-cn" x="380" y="228" text-anchor="middle">两者的自有属性都是 sayHi，原型都是 person，控制台里看起来一模一样</text>
</svg>
</figure>


### 6、寄生组合式继承

&#8195;&#8195;组合继承的不足在于调用了两次超类。一次在创建子类原型时(**原型链**)，另一次是在子类型构造函数内部(**借用构造函数**)。   
&#8195;&#8195;寄生组合式继承的基本思想是：通过借用构造函数来继承属性，通过原型链的混成形式来继承方法，是对组合式继承的一个优化。 是实现基于类型继承的最有效方式。

```js
function inheritPrototype(SubType,SuperType){
    let prototype=Object(SuperType.prototype);
    SubType.prototype=prototype;
    SubType.prototype.constructor=SubType;
}
function SuperType(name){
    this.name=name;
    this.colors=["red","blue","gren"];
}
SuperType.prototype.sayName=function(){
    console.log(name);
}
function SubType(name,age){
    //继承实例属性
    SuperType.call(this,name);
    this.age=age;
}
//继承超类的原型属性
inheritPrototype(SubType,SuperType)
SubType.prototype.sayAge=function(){
    console.log(this.age);
}
```
