---
name: universal-deliver
description: |
  通用消息投递 Skill。接收已格式化的 payload，投递到
  Email / 飞书 / 钉钉 / 企业微信 / WhatsApp / Telegram / Discord / Generic Webhook。
  脚本不做任何格式转换，只负责"把数据发出去"。
version: 1.0.0
---

# universal-deliver

## 使用原则

1. **首次使用必走引导流程**：用户没有凭证时，Agent 按 `reference/GUIDE-onboarding.md` 的对话协议逐步引导，不要一次性抛出所有字段。
2. **先 dryRun，后实发**：任何渠道首次投递都必须先跑 `--dryRun`，确认 payload 和配置正确后再真实发送。
3. **脚本只管发出去**：`delivery.js` 不做任何内容转换。如果上游传来的是原始内容（长文档、Markdown、网页正文），Agent 应先读取 `reference/adapters/<channel>.md`，按规则将内容转换为该渠道的 payload 格式，再调用投递脚本。
4. **凭证写 `.env`，不写代码**：所有 Token/Key 通过环境变量注入，参考 `.env.example`。

## 一句话说明

接收任意已格式化的 JSON payload，通过指定渠道投递出去。支持 dryRun 验证，不依赖任何外部 LLM。

## 支持渠道

| channel 参数 | 平台 | 认证方式 |
|---|---|---|
| `email` | Email (Resend / SMTP) | API Key 或 SMTP 凭证 |
| `feishu` | 飞书机器人 | Webhook URL / ID |
| `dingtalk` | 钉钉机器人 | Access Token + 可选签名 |
| `wecom` / `wechat-work` | 企业微信机器人 | Webhook Key |
| `whatsapp` | WhatsApp Business | Meta API Token |
| `telegram` | Telegram Bot | Bot Token + Chat ID |
| `discord` | Discord Webhook | Webhook URL |
| `webhook` | 通用 HTTP POST | 自定义 URL + Headers |

## 接口设计

### CLI 调用

```bash
node scripts/delivery.js \
  --input <formatted-payload.json> \
  --channel <channel-name> \
  [--dryRun]
```

### Agent Skill 调用

```js
main({ params: { formattedData, channel, config } })
```

**输入**

- `formattedData`：已格式化的 payload 对象（由上游 formatter 产出）
- `channel`：渠道名称（见上表）
- `config`：渠道凭证（见下方各渠道说明）

**输出**

```json
{
  "success": true,
  "channel": "feishu",
  "statusCode": 200,
  "response": { ... },
  "error": null,
  "details": null
}
```

## 各渠道 config 参数

### email

```json
{
  "mode": "resend",
  "resendApiKey": "re_xxx",
  "from": "digest@example.com",
  "to": "user@example.com"
}
```

SMTP 模式：

```json
{
  "mode": "smtp",
  "smtpHost": "smtp.example.com",
  "smtpPort": 587,
  "smtpSecure": false,
  "smtpUser": "user@example.com",
  "smtpPass": "password",
  "from": "digest@example.com",
  "to": "user@example.com"
}
```

### feishu

```json
{ "webhookId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" }
```

或完整 URL：

```json
{ "webhookUrl": "https://open.feishu.cn/open-apis/bot/v2/hook/xxx" }
```

### dingtalk

```json
{
  "accessToken": "your_access_token",
  "secret": "your_secret"
}
```

`secret` 可选，仅在钉钉机器人开启"加签"安全设置时需要。

### wecom / wechat-work

```json
{ "key": "your_webhook_key" }
```

超过 2048 bytes 时自动分片发送。

### whatsapp

```json
{
  "accessToken": "your_meta_access_token",
  "phoneNumberId": "your_phone_number_id",
  "recipientPhone": "+8613800138000"
}
```

### telegram

```json
{
  "botToken": "123456:ABC-DEF...",
  "chatId": "-1001234567890",
  "parseMode": "MarkdownV2"
}
```

`parseMode` 默认 `MarkdownV2`，可设为 `HTML` 或 `Markdown`。超过 4096 字符自动分片。

### discord

```json
{ "webhookUrl": "https://discord.com/api/webhooks/xxx/yyy" }
```

超过 2000 字符自动分片。

### webhook（通用）

```json
{
  "url": "https://your-endpoint.example.com/hook",
  "headers": {
    "Authorization": "Bearer your_token",
    "X-Custom-Header": "value"
  }
}
```

payload 原样 POST，不做任何转换。

## 标准工作流

### 1. dryRun 验证（必做）

```bash
node scripts/delivery.js \
  --input tmp/formatted-email.json \
  --channel email \
  --dryRun
```

应返回 `{ "success": true, "response": { "dryRun": true, ... } }`。

### 2. 正式投递

```bash
node scripts/delivery.js \
  --input tmp/formatted-email.json --channel email
```

### 3. 多渠道投递

对同一份 payload 分别调用不同渠道：

```bash
node scripts/delivery.js --input tmp/formatted-feishu.json --channel feishu
node scripts/delivery.js --input tmp/formatted-dingtalk.json --channel dingtalk
```

## 环境变量速查

所有凭证均可通过环境变量注入，无需在命令行明文传递。详见 `.env.example`。

## 故障排查

1. `Missing required config: xxx` — 检查对应渠道的环境变量或 config 参数是否设置
2. `HTTP 4xx` — 检查 Token/Key 是否正确，是否过期
3. `HTTP 429` — 触发限流，调整 `DELIVERY_RETRIES` 和 `DEL_DELAY_MS`
4. 消息被截断 — 检查 `maxChars` / `maxBytes` 配置，或上游 formatter 是否已做分片
5. Telegram `Bad Request: can't parse entities` — 切换 `parseMode` 为 `HTML` 或 `Markdown`

## 参考文档

- `reference/GUIDE-onboarding.md` — Agent 引导协议（首次配置必读）
- `reference/TEMPLATE-onboarding.md` — 对话话术模板（可直接复用）
- `reference/GUIDE-channels.md` — 各渠道 Token/Webhook 获取步骤
- `reference/adapters/README.md` — 原始内容适配指南（各渠道格式转换规则索引）
- `.env.example` — 所有环境变量模板
