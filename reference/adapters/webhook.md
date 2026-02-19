# Generic Webhook Adapter

## 接受的 payload 格式

Generic Webhook 渠道原样透传 payload，不做任何转换。

```json
{
  "任意字段": "任意值",
  "嵌套对象": { "key": "value" },
  "数组": [1, 2, 3]
}
```

delivery.js 会将整个 JSON 对象 POST 到目标 URL，`Content-Type: application/json`。

---

## 原始内容 → Webhook payload 转换规则

**Webhook 渠道不做任何内容转换。**

Agent 需要根据目标系统的接口文档，自行将原始内容组装为目标系统期望的格式，然后传给 delivery.js。

### 常见场景示例

**场景 1：目标系统接受简单 JSON**

```json
{
  "title": "今日摘要",
  "content": "正文内容...",
  "timestamp": "2026-02-19T10:00:00Z"
}
```

**场景 2：目标系统接受嵌套结构**

```json
{
  "event": "digest.daily",
  "data": {
    "subject": "今日摘要",
    "body": "正文内容...",
    "source": "rss-digest"
  },
  "metadata": {
    "version": "1.0",
    "sent_at": "2026-02-19T10:00:00Z"
  }
}
```

**场景 3：目标系统接受数组**

```json
[
  { "type": "header", "text": "今日摘要" },
  { "type": "body", "text": "正文内容..." }
]
```

---

## 自定义请求头

通过 `WEBHOOK_HEADERS` 环境变量或 config 的 `headers` 字段传入：

```json
{
  "url": "https://your-endpoint.example.com/hook",
  "headers": {
    "Authorization": "Bearer your_token",
    "X-Source": "universal-deliver",
    "X-Custom-Header": "value"
  }
}
```

---

## 限制与注意事项

- 无内容长度限制（由目标系统决定）
- 不支持附件（只发 JSON body）
- 如目标系统需要 `application/x-www-form-urlencoded` 或其他格式，当前版本不支持，需自行处理
- 目标系统返回非 2xx 状态码时，delivery.js 会标记为失败并触发重试
- 如目标系统有签名验证需求，在 `headers` 中传入预计算好的签名值
