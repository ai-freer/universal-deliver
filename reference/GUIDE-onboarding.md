# 投递渠道配置引导（Agent Playbook）

## 适用范围

本指南用于指导 Agent 帮助用户完成投递渠道的首次配置。

- 目标：让用户从 0 到 1 配好自己的投递渠道
- 范围：Email / 飞书 / 钉钉 / 企业微信 / WhatsApp / Telegram / Discord / Generic Webhook
- 原则：先 `dryRun`，后真实发送；先能通，再优化

---

## 总体流程

```text
选择渠道 -> 获取凭证 -> 写入 .env -> dryRun 验证 -> 真实发送 -> 故障排查
```

推荐对话节奏：

1. 确认用户想要的目标渠道
2. 明确该渠道所需最小配置项
3. 一步一步指导用户获取凭证
4. 指导用户写入 `.env`
5. 执行 dryRun 并解释结果
6. dryRun 通过后执行真实发送

---

## Agent 对话引导协议（必须遵循）

当用户提到"投递 / 发送 / 推送 / 通知"时，按下列顺序引导。

### Step A：确认目标

标准提问：

1. 你想发到哪个渠道？（Email / 飞书 / 钉钉 / 企业微信 / WhatsApp / Telegram / Discord / 自定义 Webhook）
2. 你是先做联调（dryRun）还是直接实发？

### Step B：收集最小必填项

使用"动态追问"而不是一次性展开所有渠道：

1. 先确认用户已选渠道（可多选）
2. 每次只追问当前渠道的最小必填项
3. 收到后立即进入 `.env` 核对与 dryRun

按渠道只问必须项，减少用户负担：

| 渠道 | 最小必填项 |
|------|-----------|
| `email(resend)` | `EMAIL_FROM`、`EMAIL_TO`、`RESEND_API_KEY` |
| `email(smtp)` | `EMAIL_FROM`、`EMAIL_TO`、`SMTP_HOST`、`SMTP_PORT`、`SMTP_SECURE`、`SMTP_USER`、`SMTP_PASS` |
| `feishu` | `FEISHU_WEBHOOK_URL`（或 `FEISHU_WEBHOOK_ID`） |
| `dingtalk` | `DINGTALK_ACCESS_TOKEN`（可选 `DINGTALK_SECRET`） |
| `wecom` | `WECOM_KEY` |
| `whatsapp` | `WHATSAPP_ACCESS_TOKEN`、`WHATSAPP_PHONE_NUMBER_ID`、`WHATSAPP_RECIPIENT_PHONE` |
| `telegram` | `TELEGRAM_BOT_TOKEN`、`TELEGRAM_CHAT_ID` |
| `discord` | `DISCORD_WEBHOOK_URL` |
| `webhook` | `WEBHOOK_URL`（可选 `WEBHOOK_HEADERS`） |

### Step C：配置写入与核对

引导用户写入 `.env` 后，逐项核对字段名和是否有多余空格。

### Step D：执行 dryRun

```bash
node scripts/delivery.js \
  --input <formatted-payload.json> \
  --channel <channel> \
  --dryRun
```

检查：
- `success: true`
- `channel` 是否正确
- payload 是否符合预期（收件人、标题、消息体）

### Step E：执行真实发送

dryRun 通过后再实发。实发失败时优先查看 `error` 字段并按渠道排错。

### Step F：成功闭环

确认用户已在目标渠道看到消息，并记录最终可复用配置。

---

## 排错决策树

```text
success=false?
  ├─ Missing required config
  │   └─ 检查 .env 字段名、值是否为空
  ├─ HTTP 4xx
  │   └─ 检查凭证是否正确/过期
  ├─ HTTP 429
  │   └─ 触发限流，调整 DELIVERY_RETRIES 和 DEL_DELAY_MS
  ├─ business code 非 0（飞书/钉钉/企业微信）
  │   └─ 检查平台安全策略/签名配置
  ├─ Telegram: Bad Request: can't parse entities
  │   └─ 切换 TELEGRAM_PARSE_MODE=HTML
  └─ 其他
      └─ 打印完整 result 并逐段定位
```

---

## 相关文件

- `scripts/delivery.js` — 核心投递脚本
- `.env.example` 境变量模板
- `reference/GUIDE-channels.md` — 各渠道 Token 获取步骤
- `reference/TEMPLATE-onboarding.md` — 首轮引导话术模板
