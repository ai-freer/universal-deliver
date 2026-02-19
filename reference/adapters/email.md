# Email Adapter

## 接受的 payload 格式

```json
{
  "subject": "邮件标题",
  "html": "<h1>正文 HTML</h1>",
  "text": "纯文本备用版本",
  "attachments": [
    { "filename": "report.pdf", "path": "/tmp/report.pdf" },
    { "filename": "data.csv", "content": "<base64字符串>", "encoding": "base64" }
  ]
}
```

- `subject`：必填
- `html`：推荐提供，邮件客户端优先渲染
- `text`：可选，作为 HTML 不可用时的备用
- `attachments`：可选，支持本地路径或 base64 内容

---

## 原始内容 → Email payload 转换规则

### 标题

- 有 `title` → 直接用作 `subject`
- 无 `title` → 用正文前 50 个字符作为 subject，末尾加 `...`

### 正文

将 `body`（Markdown 或纯文本）转换为 HTML：

| Markdown 语法 | HTML 输出 |
|---|---|
| `# 标题` | `<h1>标题</h1>` |
| `## 二级标题` | `<h2>二级标题</h2>` |
| `**粗体**` | `<strong>粗体</strong>` |
| `_斜体_` | `<em>斜体</em>` |
| `` `代码` `` | `<code>代码</code>` |
| `- 列表项` | `<ul><li>列表项</li></ul>` |
| `[文字](url)` | `<a href="url">文字</a>` |
| 空行 | `<br>` 段落分隔 |

同时生成 `text` 字段：去掉所有 Markdown 标记，保留换行结构。

### 附件

- 原始内容中的 `attachments` 直接透传到 payload
- Resend 模式：`path` 需转为 `content`（base64 读取文件内容）
- SMTP 模式：`path` 直接传给 nodemailer，无需转换

---

## 示例

**输入（原始内容）：**

```json
{
  "title": "本周 RSS 摘要",
  "body": "## 今日要闻\n\n- **AI 新进展**：...\n- **科技动态**：...\n\n[查看原文](https://example.com)",
  "attachments": [{ "filename": "full-report.pdf", "path": "/tmp/full-report.pdf" }]
}
```

**输出（Email payload）：**

```json
{
  "subject": "本周 RSS 摘要",
  "html": "<h2>今日要闻</h2><ul><li><strong>AI 新进展</strong>：...</li><li><strong>科技动态</strong>：...</li></ul><p><a href=\"https://example.com\">查看原文</a></p>",
  "text": "今日要闻\n\n- AI 新进展：...\n- 科技动态：...\n\n查看原文：https://example.com",
  "attachments": [{ "filename": "full-report.pdf", "path": "/tmp/full-report.pdf" }]
}
```

---

## 限制与注意事项

- 无长度限制，适合长文档
- HTML 中避免使用内联 `<style>` 大块样式，部分邮件客户端会过滤
- 附件总大小建议不超过 10MB（Resend 限制）
- `EMAIL_FROM` 的域名需在 Resend 控制台验证，否则只能用 `onboarding@resend.dev` 测试
