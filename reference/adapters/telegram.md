# Telegram Adapter

## 接受的 payload 格式

```json
{
  "text": "正文内容",
  "parse_mode": "MarkdownV2"
}
```

`parse_mode` 可选值：`MarkdownV2`（推荐）、`HTML`、`Markdown`（旧版，不推荐）。

> `chat_id` 和 `bot_token` 由 delivery.js 从环境变量自动填入，payload 中不需要包含。

---

## 原始内容 → Telegram payload 转换规则

### parse_mode 选择

- 内容有结构（标题、列表、链接）→ 用 `MarkdownV2`
- 内容含大量特殊字符（代码、URL）→ 用 `HTML`（转义更简单）
- 纯文本 → 省略 `parse_mode`

### MarkdownV2 转义规则（重要）

MarkdownV2 要求对以下字符转义：`_ * [ ] ( ) ~ ` > # + - = | { } . !`

凡是不希望被解析为格式标记的字符，必须加 `\` 前缀。

常见转换：

| Markdown 语法 | MarkdownV2 输出 |
|---|---|
| `**粗体**` | `*粗体*` |
| `_斜体_` | `_斜体_` |
| `` `代码` `` | `` `代码` `` |
| `[文字](url)` | `[文字](url)` |
| `# 标题` | `*标题*`（粗体模拟） |
| `- 列表项` | `• 列表项`（转义 `-`） |
| 普通句号 `.` | `\.` |
| 普通感叹号 `!` | `\!` |

**建议**：如果正文含大量普通标点，改用 `HTML` 模式更安全。

### HTML 模式转换

| 效果 | HTML 标签 |
|------|----------|
| 粗体 | `<b>文字</b>` |
| 斜体 | `<i>文字</i>` |
| 代码 | `<code>代码</code>` |
| 代码块 | `<pre>代码块</pre>` |
| 链接 | `<a href="url">文字</a>` |

### 标题处理

Telegram 没有独立标题字段，将 `title` 加粗放在正文开头：

- MarkdownV2：`*{title}*\n\n{body}`
- HTML：`<b>{title}</b>\n\n{body}`

### 长度与分片

- Telegram 单条消息限制 **4096 字符**
- `delivery.js` 的 `splitByChars` 自动分片
- 分片时每片是独立消息，建议在开头加序号：`[1/3] ...`

---

## 示例

**输入（原始内容）：**

```json
{
  "title": "今日摘要",
  "body": "## 要闻\n\n- AI 新进展：OpenAI 发布新模型\n- 开源动态：Llama 4 正式发布\n\n[查看原文](https://example.com)"
}
```

**输出（Telegram payload，HTML 模式）：**

```json
{
  "text": "<b>今日摘要</b>\n\n<b>要闻</b>\n\n• AI 新进展：OpenAI 发布新模型\n• 开源动态：Llama 4 正式发布\n\n<a href=\"https://example.com\">查看原文</a>",
  "parse_mode": "HTML"
}
```

---

## 限制与注意事项

- MarkdownV2 转义错误会导致 `Bad Request: can't parse entities`，遇到此错误切换为 `HTML` 模式
- 不支持附件（文件发送需要使用 `sendDocument` API，格式不同）
- `TELEGRAM_PARSE_MODE` 环境变量可设置默认 parse_mode（默认 `MarkdownV2`）
- `TELEGRAM_MAX_CHARS` 环境变量可调整分片阈值（默认 4096）
