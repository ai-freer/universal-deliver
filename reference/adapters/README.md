# Content Adapter 参考文档

## 用途

当上游传来的是**原始内容**（长文档、Markdown、网页正文、纯文本）而非已格式化的 payload 时，Agent 应先读取对应渠道的 adapter 文档，按其规则将原始内容转换为该渠道接受的 payload 格式，再调用 `delivery.js` 发出。

`delivery.js` 本身不做任何内容转换，只负责把 payload 发出去。

---

## 使用流程

```
上游原始内容
    ↓
Agent 读取 reference/adapters/<channel>.md
    ↓
Agent 按规则生成 formatted payload（写入 tmp/formatted-<channel>.json）
    ↓
node scripts/delivery.js --input tmp/formatted-<channel>.json --channel <channel> --dryRun
    ↓
dryRun 通过后去掉 --dryRun 实发
```

---

## 各渠道文档

| 渠道 | 文档 | 核心限制 |
|------|------|---------|
| Email | [email.md](email.md) | 无长度限制，支持 HTML + 附件 |
| 飞书 | [feishu.md](feishu.md) | 卡片 JSON，单条无硬限制 |
| 钉钉 | [dingtalk.md](dingtalk.md) | Markdown，约 20000 chars |
| 企业微信 | [wecom.md](wecom.md) | 纯文本，2048 bytes/条，自动分片 |
| WhatsApp | [whatsapp.md](whatsapp.md) | 纯文本，4096 chars/条，自动分片 |
| Telegram | [telegram.md](telegram.md) | 纯文本或 HTML，4096 chars/条，自动分片 |
| Discord | [discord.md](discord.md) | 纯文本，2000 chars/条，自动分片 |
| Generic Webhook | [webhook.md](webhook.md) | 原样透传，无转换 |

---

## 原始内容字段约定

Agent 从上游接收原始内容时，建议使用以下统一结构：

```json
{
  "title": "可选标题",
  "body": "正文，Markdown 或纯文本",
  "attachments": [
    { "filename": "report.pdf", "path": "/tmp/report.pdf" }
  ]
}
```

- `title`：可选，用于邮件 subject、飞书卡片 header、钉钉 markdown title
- `body`：必填，主体内容
- `attachments`：可选，仅 Email 渠道支持

各渠道 adapter 文档会说明如何将这些字段映射到该渠道的 payload 格式。
