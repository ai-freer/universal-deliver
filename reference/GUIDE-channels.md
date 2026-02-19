# 各渠道配置指南

## Email

### Resend（推荐）

1. 注册 [resend.com](https://resend.com)
2. 进入 API Keys → Create API Key
3. 填入 `RESEND_API_KEY`
4. 发件域名需在 Resend 完成 DNS 验证，`EMAIL_FROM` 使用该域名下的地址

### SMTP

填入 `SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS`，常见配置：

| 服务商 | HOST | PORT | SECURE |
|--------|------|------|--------|
| Gmail | smtp.gmail.com | 587 | false |
| QQ 邮箱 | smtp.qq.com | 587 | false |
| 163 邮箱 | smtp.163.com | 465 | true |
| Outlook | smtp.office365.com | 587 | false |

Gmail 需开启"应用专用密码"，`SMTP_PASS` 填应用密码而非账号密码。

---

## 飞书机器人

1. 飞书群 → 设置 → 机器人 → 添加机器人 → 自定义机器人
2. 复制 Webhook 地址，格式为 `https://open.feishu.cn/open-apis/bot/v2/hook/{id}`
3. 填入 `FEISHU_WEBHOOK_ID`（只填 `{id}` 部分）或 `FEISHU_WEBHOOK_URL`（完整地址）
4. 安全设置：建议开启"IP 白名单"或"关键词"，不建议开启"签名校验"（当前版本不支持）

---

## 钉钉机器人

1. 钉钉群 → 群设置 → 机器人 → 添加机器人 → 自定义
2. 安全设置选择"加签"（推荐）或"关键词"
3. 复制 Webhook 地址，从 URL 中提取 `access_token=xxx` 的值填入 `DINGTALK_ACCESS_TOKEN`
4. 若选了"加签"，将签名密钥填入 `DINGTALK_SECRET`

**常见错误**

- `errcode: 310000` — 消息内容不包含关键词（关键词安全模式）
- `errcode: 900001` — access_token 无效

---

## 企业微信机器人

1. 企业微信群 → 右键群名 → 添加群机器人 → 新建机器人
2. 复制 Webhook 地址，从 URL 中提取 `key=xxx` 的值填入 `WECOM_KEY`

text 消息限制 2048 bytes，超长时自动分片发送。

---

## WhatsApp Business

1. 进入 [Meta for Developers](https://developers.facebook.com)
2. 创建应用 → 添加 WhatsApp 产品
3. 在 WhatsApp → API Setup 获取：
   - `Phone Number ID` → `WHATSAPP_PHONE_NUMBER_ID`
   - Access Token → `WHATSAPP_ACCESS_TOKEN`
4. `WHATSAPP_RECIPIENT_PHONE` 填接收方手机号（含国际区号，如 `+8613800138000`）

正式上线需完成 Meta Business 验证，测试阶段只能发给已验证的测试号码。

---

## Telegram Bot

1. 在 Telegram 中找 [@BotFather](https://t.me/BotFather)，发送 `/newbot`
2. 按提示设置名称，获取 Bot Token → `TELEGRAM_BOT_TOKEN`
3. 获取 Chat ID：
   - 个人：向 Bot 发一条消息，访问 `https://api.telegram.org/bot{TOKEN}/getUpdates`，找 `chat.id`
   - 群组：将 Bot 加入群，发消息后同样用 `getUpdates` 获取，群组 ID 为负数
   - 频道：将 Bot 设为管理员，Chat ID 格式为 `@channel_username` 或数字 ID
4. 填入 `TELEGRAM_CHAT_ID`

**parseMode 说明**

- `MarkdownV2`（默认）：特殊字符需转义
- `HTML`：使用 `<b>` `<i>` `<a>` 等标签，更稳定，推荐
- 若收到 `Bad Request: can't parse entities`，切换为 `HTML` 模式

---

## Discord Webhook

1. Discord 频道 → 编辑频道 → 整合 → Webhook → 新建 Webhook
2. 复制 Webhook URL → `DISCORD_WEBHOOK_URL`

单条消息限制 2000 字符，超长时自动分片。

---

## Generic Webhook

适用于任意支持 HTTP POST + JSON 的系统（n8n、Make、Zapier、自建服务等）。

```bash
WEBHOOK_URL=https://your-endpoint.example.com/hook
WEBHOOK_HEADERS={"Authorization":"Bearer token","X-Source":"universal-deliver"}
```

payload 原样透传，不做任何格式转换。
