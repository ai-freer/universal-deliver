# 钉钉 Adapter

## 接受的 payload 格式

推荐使用 **Markdown 消息**类型：

```json
{
  "msgtype": "markdown",
  "markdown": {
    "title": "消息标题（仅在通知栏和会话列表显示）",
    "text": "# 正文标题\n\n正文内容（支持钉钉 Markdown）"
  }
}
```

简单文本消息：

```json
{
  "msgtype": "text",
  "text": { "content": "纯文本内容" }
}
```

---

## 原始内容 → 钉钉 payload 转换规则

### 标题

- `markdown.title`：用于通知栏预览，有 `title` 直接用，无则取正文前 20 字符
- `markdown.text` 开头：用 `# title` 作为正文第一行（可选，让消息内有明显标题）

### 正文

`body` 内容直接放入 `markdown.text`，钉钉 Markdown 与标准 Markdown 基本兼容：

| 效果 | 语法 |
|------|------|
| 标题 | `# H1`、`## H2`、`### H3` |
| 粗体 | `**文字**` |
| 斜体 | `*文字*` |
| 链接 | `[文字](url)` |
| 图片 | `![alt](url)` |
| 无序列表 | `- 项目` |
| 有序列表 | `1. 项目` |
| 引用 | `> 引用` |
| 代码块 | ` ```代码``` ` |

不支持：表格、HTML 标签、内联样式。

### 长度处理

- 钉钉 Markdown 消息约 **20000 字符**上限
- 超出时截断，在末尾加 `\n\n> ⚠️ 内容已截断，完整版请查看原始来源`
- 如需发送完整内容，考虑拆分为多条消息（每条独立调用 delivery.js）

---

## 示例

**输入（原始内容）：**

```json
{
  "title": "每日科技摘要",
  "body": "## 今日要闻\n\n- **AI 新进展**：...\n- **开源动态**：...\n\n[查看原文](https://example.com)"
}
```

**输出（钉钉 payload）：**

```json
{
  "msgtype": "markdown",
  "markdown": {
    "title": "每日科技摘要",
    "text": "# 每日科技摘要\n\n## 今日要闻\n\n- **AI 新进展**：...\n- **开源动态**：...\n\n[查看原文](https://example.com)"
  }
}
```

---

## 限制与注意事项

- `markdown.title` 只在通知栏显示，不出现在消息正文
- 若机器人开启了**关键词安全设置**，正文中必须包含指定关键词，否则发送失败
- 若开启了**加签安全设置**，需配置 `DINGTALK_SECRET`，delivery.js 会自动计算签名
- 不支持附件
