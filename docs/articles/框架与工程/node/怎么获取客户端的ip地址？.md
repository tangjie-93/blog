---
title: 怎么获取客户端的 ip 地址？
date: '2020-09-04'
updated: '2026-12-22'
type: 技术
tags: node
note: "结合服务端请求对象和代理头部，说明在 `Node.js` 中获取客户端 `IP` 的常见写法、代理链解析和可信代理配置注意事项。"
---

## 1、获取客户端 `IP` 的代码示例

```js
/**
@getClientIP
@desc 获取用户 ip 地址
@param {Object} req - 请求
*/
function getClientIP(req) {
    return req.headers['x-forwarded-for'] || // 判断是否有反向代理 IP
    req.connection.remoteAddress || // 判断 connection 的远程 IP
    req.socket.remoteAddress || // 判断后端的 socket 的 IP
    req.connection.socket.remoteAddress;
};
```

## 2、为什么不能直接信任 `X-Forwarded-For`

`req.socket.remoteAddress` 表示与当前 `Node.js` 进程直接建立连接的地址。如果应用前面有反向代理，它通常是代理地址，而不是用户地址。代理可能通过 `X-Forwarded-For` 传递原始地址，但这个请求头只有在代理可信时才应使用；客户端可以在没有可信代理覆盖它时自行伪造该字段。

`X-Forwarded-For` 可能是逗号分隔的地址链，常见格式是 `client, proxy-a, proxy-b`。不要无条件取第一个值，也不要把字符串直接写入日志或拼进查询语句。应由网关清理并重建头部，再根据已知代理数量或可信代理网段从右向左选择地址。

```js
function getClientIp(req, trustedProxy = false) {
  const direct = req.socket?.remoteAddress || req.connection?.remoteAddress || ''
  if (!trustedProxy) return direct

  const chain = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean)
  return chain[0] || direct
}
```

这段示例只展示数据流，不足以替代生产环境的代理信任配置。实际项目应由 `Nginx`、负载均衡器或框架的 `trust proxy` 选项统一定义可信边界，并处理 IPv4、IPv6 和端口格式。

## 3、IP 地址的使用边界

客户端 `IP` 适合用于日志、审计、限流维度和异常分析，但不应单独作为身份认证依据。移动网络、公司出口、代理和 `IPv6` 隐私地址都会让同一用户的地址变化；如果用于限流，也应结合账号、设备或会话等维度，并明确代理层是否已经做过限流。

如果需要判断请求来源，优先使用代理层提供的结构化字段，并在进入业务代码前完成格式校验。不要把未经校验的地址直接用于 SQL、文件路径、命令参数或 HTML 输出。