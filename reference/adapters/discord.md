# Discord Adapter

## 接受的 payload 格式

Discord Webhook 支持纯文本和富文本（embeds）两种方式。

**纯文本消息：**

```json
{
  "content": "正文内容（纯文本或有限 Markdown）"
}
```

**富文本 Embed（推荐用于结构化内容）：**

```json
{
  "embeds": [
    {
      "title": "标题",
      "description": "正文内容（支持 Discord Markdown）",
      "color": 5814783,
      "footer": { "text": "页脚文字" },
      "url": "https://example.com"
    }
  ]
}
```

---

## 原始内容 → Discord payload 转换规则

### 格式选择

- 有标题 + 结构化内容 → 用 `embeds`（视觉效果更好）
- 简单通知 → 用 `content`

### Discord Markdown 支持的语法

Discord 的 `content` 和 `embeds.description` 都支持：

| 效果 | 语法 |
|------|------|
| 粗体 | `**文字**` |
| 斜体 | `*文字*` 或 `_文字_` |
| 下划线 | `__文字__` |
| 删除线 | `~~文字~~` |
| 代码 | `` `代码` `` |
| 代码块 | ` ```语言\n代码\n``` ` |
| 引用 | `> 引用` |
| 链接 | 直接粘贴 URL（自动预览）或 `[文字](url)`（仅 embed 支持） |

不支持：`#` 标题语法（用粗体模拟）、HTML 标签。

### Embed 颜色

`color` 字段为十进制整数（RGB 转换）：

| 场景 | 颜色 | 十进制值 |
|------|------|---------|
| 普通信息 | 蓝色 `#5865F2` | 5793266 |
| 成功 | 绿色 `#57F287` | 5763719 |
| 警告 | 黄色 `#FEE75C` | 16705372 |
| 错误 | 红色 `#ED4245` | 15548997 |

### 标题处理

- Embed 模式：`title` → `embeds[0].title`
- Content 模式：`**{title}**\n\n{body}`

### 长度与分片

- `content` 字段限制 **2000 字符**
- `embeds.description` 限制 **4096 字符**
- `delivery.js` 的 `splitByChars` 按 2000 字符自动分片（针对 `content`）
- 使用 embed 时，description 超过 4096 字符需手动分片为多个 embed 或多条消息

---

## 示例

**输入（原始内容）：**

```json
{
  "title": "今日 AI 摘要",
  "body": "**GPT-5 发布**：OpenAI 今日...\n\n**开源动态**：Llama 4...\n\n[查看原文](https://example.com)"
}
```

**输出（Discord payload，embed 模式）：**

```json
{
  "embeds": [
    {
      "title": "今日 AI 摘要",
      "description": "**GPT-5 发布**：OpenAI 今日...\n\n**开源动态**：Llama 4...\n\n[查看原文](https://example.com)",
      "color": 5793266
    }
  ]
}
```

**输出（Discord payload，content 模式）：**

```json
{
  "content": "**今日 AI 摘要**\n\n**GPT-5 发布**：OpenAI 今日...\n\n**开源动态**：Llama 4...\n\nhttps://example.com"
}
```

---

## 限制与注意事项

- Discord Webhook 发送成功返回 HTTP 204（无响应体），delivery.js 已处理
- 不支持附件（文件上传需要 multipart/form-data，格式不同）
- URL 在 `content` 中会自动生成预览卡片，如不需要可在 URL 前后加 `<>` 禁用：`<https://example.com>`
- `DISCORD_MAX_CHARS` 环境变量可调整分片阈值（默认 2000）
