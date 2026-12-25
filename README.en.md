# universal-deliver

English | [中文](README.md)

Universal message delivery tool. Takes pre-formatted JSON payloads and delivers them to Email / Feishu (Lark) / DingTalk / WeCom / WhatsApp / Telegram / Discord / Generic Webhook.

The script only handles delivery — no content formatting or transformation.

## Supported Channels

| channel | Platform | Auth |
|---|---|---|
| `email` | Email (Resend / SMTP) | API Key or SMTP credentials |
| `feishu` | Feishu (Lark) Bot | Webhook URL / ID |
| `dingtalk` | DingTalk Bot | Access Token + optional signing secret |
| `wecom` / `wechat-work` | WeCom Bot | Webhook Key |
| `whatsapp` | WhatsApp Business | Meta API Token |
| `telegram` | Telegram Bot | Bot Token + Chat ID |
| `discord` | Discord Webhook | Webhook URL |
| `webhook` | Generic HTTP POST | Custom URL + Headers |

## Requirements

- Node.js >= 18.0.0
- SMTP mode requires `nodemailer`: `npm install nodemailer`

## Quick Start

### 1. Configure credentials

```bash
cp .env.example .env
# Edit .env with your target channel credentials
```

### 2. Prepare a payload

Create a JSON file with the formatted data for your target channel. For example, Feishu:

```json
{
  "msg_type": "text",
  "content": { "text": "Hello from universal-deliver" }
}
```

Email requires `subject` + `html` or `text`:

```json
{
  "subject": "Test Email",
  "html": "<h1>Hello</h1><p>This is a test.</p>"
}
```

### 3. Dry run (recommended before first real send)

```bash
node scripts/delivery.js \
  --input payload.json \
  --channel feishu \
  --dryRun
```

Verify the output shows `"success": true` and the payload looks correct before sending for real.

### 4. Send

```bash
node scripts/delivery.js \
  --input payload.json \
  --channel feishu
```

## CLI Usage

```bash
node scripts/delivery.js --input <file.json> --channel <channel> [--dryRun]
```

| Argument | Description |
|---|---|
| `--input`, `-i` | Path to the payload JSON file |
| `--channel`, `-c` | Channel name: email / feishu / dingtalk / wecom / whatsapp / telegram / discord / webhook |
| `--dryRun` | Validate config and payload without actually sending |

## Programmatic API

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

## Channel Configuration

### Email

Resend mode:

```json
{
  "mode": "resend",
  "resendApiKey": "re_xxx",
  "from": "sender@example.com",
  "to": "recipient@example.com"
}
```

SMTP mode:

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

### Feishu (Lark)

```json
{ "webhookId": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" }
```

### DingTalk

```json
{
  "accessToken": "your_access_token",
  "secret": "your_secret"
}
```

`secret` is only required when the bot has "signing" security enabled.

### WeCom

```json
{ "key": "your_webhook_key" }
```

Messages exceeding 2048 bytes are automatically chunked.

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

`parseMode` defaults to `MarkdownV2`. Can be set to `HTML` or `Markdown`. Messages exceeding 4096 characters are automatically chunked.

### Discord

```json
{ "webhookUrl": "https://discord.com/api/webhooks/xxx/yyy" }
```

Messages exceeding 2000 characters are automatically chunked.

### Generic Webhook

```json
{
  "url": "https://your-endpoint.example.com/hook",
  "headers": { "Authorization": "Bearer your_token" }
}
```

Payload is POSTed as-is with no transformation.

## Retry Behavior

All channels include built-in exponential backoff retry. Configurable via environment variables or config params:

| Param | Env Variable | Default | Description |
|---|---|---|---|
| `retries` | `DELIVERY_RETRIES` | 3 | Max retry attempts |
| `baseDelayMs` | `DEL_DELAY_MS` | 800 | Base delay (ms) |
| `maxDelayMs` | `DELIVERY_MAX_DELAY_MS` | 5000 | Max delay (ms) |

## Environment Variables

All credentials can be injected via a `.env` file. See [.env.example](.env.example) for the full template.

## Troubleshooting

| Error | What to check |
|---|---|
| `Missing required config: xxx` | Ensure the env variable or config param is set |
| `HTTP 4xx` | Verify Token/Key is correct and not expired |
| `HTTP 429` | Rate limited — increase `DELIVERY_RETRIES` and `DEL_DELAY_MS` |
| Message truncated | Check `maxChars` / `maxBytes` config |
| Telegram `can't parse entities` | Switch `parseMode` to `HTML` |

## License

This project is licensed under [MITNC-1.0](LICENSE) (MIT + NO CLAUDE License). See the root [`LICENSE`](LICENSE) file. Canonical text: [MITNC v1.0](https://github.com/the-shop/mitnc/blob/v1.0/LICENSE).

`SPDX-License-Identifier: LicenseRef-MITNC-1.0`
