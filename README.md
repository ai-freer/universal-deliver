# universal-deliver

[English](README.en.md) | 中文

通用消息投递工具。接收已格式化的 JSON payload，投递到 Email / 飞书 / 钉钉 / 企业微信 / WhatsApp / Telegram / Discord / Generic Webhook。

脚本只负责"把数据发出去"，不做任何内容格式转换。

## 支持渠道

| channel | 平台 | 认证方式 |
|---|---|---|
| `email` | Email (Resend / SMTP) | API Key 或 SMTP 凭证 |
| `feishu` | 飞书机器人 | Webhook URL / ID |
| `dingtalk` | 钉钉机器人 | Access Token + 可选签名 |
| `wecom` / `wechat-work` | 企业微信机器人 | Webhook Key |
| `whatsapp` | WhatsApp Business | Meta API Token |
| `telegram` | Telegram Bot | Bot Token + Chat ID |
| `discord` | Discord Webhook | Webhook URL |
| `webhook` | 通用 HTTP POST | 自定义 URL + Headers |

## 环境要求

- Node.js >= 18.0.0
- SMTP 模式需额外安装 `nodemailer`：`npm install nodemailer`

## 快速开始

### 1. 配置凭证

```bash
cp .env.example .env
# 编辑 .env，填入目标渠道的凭证
```

### 2. 准备 payload

创建一个 JSON 文件，内容为目标渠道所需的格式化数据。例如飞书：

```json
{
  "msg_type": "text",
  "content": { "text": "Hello from universal-deliver" }
}
```

Email 则需要 `subject` + `html` 或 `text`：

```json
{
  "subject": "测试邮件",
  "html": "<h1>Hello</h1><p>This is a test.</p>"
}
```

### 3. dryRun 验证（推荐首次必做）

```bash
node scripts/delivery.js \
  --input payload.json \
  --channel feishu \
  --dryRun
```

确认输出 `"success": true` 且 payload 正确后再正式发送。

### 4. 正式投递

```bash
node scripts/delivery.js \
  --input payload.json \
  --channel feishu
```

## CLI 用法

```bash
node scripts/delivery.js --input <file.json> --channel <channel> [--dryRun]
```

| 参数 | 说明 |
|---|---|
| `--input`, `-i` | payload JSON 文件路径 |
| `--channel`, `-c` | 渠道名称：email / feishu / dingtalk / wecom / whatsapp / telegram / discord / webhook |
| `--dryRun` | 仅验证配置和 payload，不实际发送 |

## 编程接口

```js
const { main } = require('./scripts/delivery');

const result = await main({
  params: {
    formattedData: { msg_type: 'text', content: { text: 'Hello' } },
    channel: 'feishu',
    config: { webhookId: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' },
  },
});

console.log(result);
// { success: true, channel: 'feishu', statusCode: 200, response: {...}, error: null, details: null }
```

## 各渠道配置

### Email

Resend 模式：

```json
{
  "mode": "resend",
  "resendApiKey": "re_xxx",
  "from": "sender@example.com",
  "to": "recipient@example.com"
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
  "from": "sender@example.com",
  "to": "recipient@example.com"
}
```

### 飞书

```json
{ "webhookId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" }
```

### 钉钉

```json
{
  "accessToken": "your_access_token",
  "secret": "your_secret"
}
```

`secret` 仅在开启"加签"安全设置时需要。

### 企业微信

```json
{ "key": "your_webhook_key" }
```

超过 2048 bytes 自动分片发送。

### WhatsApp

```json
{
  "accessToken": "your_meta_access_token",
  "phoneNumberId": "your_phone_number_id",
  "recipientPhone": "+8613800138000"
}
```

### Telegram

```json
{
  "botToken": "123456:ABC-DEF...",
  "chatId": "-1001234567890",
  "parseMode": "MarkdownV2"
}
```

`parseMode` 默认 `MarkdownV2`，可设为 `HTML` 或 `Markdown`。超过 4096 字符自动分片。

### Discord

```json
{ "webhookUrl": "https://discord.com/api/webhooks/xxx/yyy" }
```

超过 2000 字符自动分片。

### 通用 Webhook

```json
{
  "url": "https://your-endpoint.example.com/hook",
  "headers": { "Authorization": "Bearer your_token" }
}
```

payload 原样 POST，不做转换。

## 重试机制

所有渠道内置指数退避重试，可通过环境变量或 config 参数调整：

| 参数 | 环境变量 | 默认值 | 说明 |
|---|---|---|---|
| `retries` | `DELIVERY_RETRIES` | 3 | 最大重试次数 |
| `baseDelayMs` | `DEL_DELAY_MS` | 800 | 基础延迟（ms） |
| `maxDelayMs` | `DELIVERY_MAX_DELAY_MS` | 5000 | 最大延迟（ms） |

## 环境变量

所有凭证均可通过 `.env` 文件注入，完整模板见 [.env.example](.env.example)。

## 故障排查

| 错误信息 | 排查方向 |
|---|---|
| `Missing required config: xxx` | 检查环境变量或 config 参数是否设置 |
| `HTTP 4xx` | Token/Key 是否正确、是否过期 |
| `HTTP 429` | 触发限流，调大 `DELIVERY_RETRIES` 和 `DEL_DELAY_MS` |
| 消息被截断 | 检查 `maxChars` / `maxBytes` 配置 |
| Telegram `can't parse entities` | 切换 `parseMode` 为 `HTML` |

## License

本项目采用 [MITNC-1.0](LICENSE)（MIT + NO CLAUDE License）授权。完整文本见仓库根目录 [`LICENSE`](LICENSE)，规范文本见 [MITNC v1.0](https://github.com/the-shop/mitnc/blob/v1.0/LICENSE)。

`SPDX-License-Identifier: LicenseRef-MITNC-1.0`
