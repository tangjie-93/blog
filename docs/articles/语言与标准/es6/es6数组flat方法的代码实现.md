---
title: es6 数组 flat 方法的代码实现
date: '2020-01-14'
updated: '2026-11-21'
type: 技术
tags: es6
note: 拆解 `Array.prototype.flat` 的递归展平、深度控制和稀疏数组处理，并手写兼容实现以理解其原理。
---
&#8195;&#8195;`ES6`的数组的flat方法的主要作用是进行数组降维处理。该方法返回的是一个新数组，对原数组没有影响。

## 1、方法一：`reduce` 与扩展运算符

```javascript 
function flat1(arr){
    return arr.reduce((accu,cur)=>{
        return Array.isArray(cur)?[...accu,...flat1(cur)]:[...accu,cur]
    } ,[]);
}
```
## 2、方法二：`reduce` 与 `concat`

```javascript 
function flat2(arr){
    return arr.reduce((accu,cur)=>{
        return Array.isArray(cur)?accu.concat(flat2(cur)):accu.concat(cur);
    } ,[]);
}
```
## 3、方法三：循环出栈与逆序

通过判断数组中最后一个元素是否数组，是的话，就继续循环取最后一个元素，直到最后一个元素不为数组为止,然后再将数组逆序放入一个新的数组。

```javascript
function flat3(arr){
    let res=[];
    let cloneArr=[...arr];
    while(cloneArr.length){
        let lastEle=cloneArr.pop();
        if(Array.isArray(lastEle)){
            cloneArr.push(...lastEle);
        }else{
            res.push(lastEle);
        }
    }
    return res.reverse();
}
```
### 3.1 方法三的改进

```javascript
function flat3(arr){
    let res=[];
    let cloneArr=[...arr];
    while(cloneArr.length){
        let lastEle=cloneArr.pop();
        if(Array.isArray(lastEle)){
            cloneArr.push(...lastEle);
        }else{
            //此时最后一个元素不是数组了，此时已经是一维数组
            return cloneArr.concat(lastEle);
        }
    }
}
```
## 4、方法四：`some` 与 `concat`

```javascript
//实现思想跟方法3差不多
function flat4(arr){
    while(arr.some(item=>Array.isArray(item))){
        arr=[].concat(...arr);
    }
    return arr;
}
```