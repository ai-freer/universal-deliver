# 飞书 Adapter

## 接受的 payload 格式

飞书机器人支持多种消息类型，推荐使用**卡片消息**（interactive）展示结构化内容。

```json
{
  "msg_type": "interactive",
  "card": {
    "header": {
      "title": { "tag": "plain_text", "content": "标题" },
      "template": "blue"
    },
    "elements": [
      { "tag": "div", "text": { "tag": "lark_md", "content": "正文内容（支持飞书 Markdown）" } },
      { "tag": "hr" },
      { "tag": "div", "text": { "tag": "lark_md", "content": "第二段内容" } }
    ]
  }
}
```

简单文本消息（不需要卡片时）：

```json
{
  "msg_type": "text",
  "content": { "text": "纯文本内容" }
}
```

---

## 原始内容 → 飞书 payload 转换规则

### 标题

- 有 `title` → 用作卡片 `header.title.content`
- 无 `title` → 用正文前 30 个字符，末尾加 `...`

### 正文分段

将 `body` 按段落（连续两个换行）拆分，每段生成一个 `div` element：

```json
{ "tag": "div", "text": { "tag": "lark_md", "content": "<段落内容>" } }
```

段落之间插入分隔线：

```json
{ "tag": "hr" }
```

### 飞书 Markdown 支持的语法

飞书卡片的 `lark_md` 支持以下语法（与标准 Markdown 有差异）：

| 效果 | 语法 |
|------|------|
| 粗体 | `**文字**` |
| 斜体 | `_文字_` |
| 链接 | `[文字](url)` |
| 代码 | `` `代码` `` |
| 有序列表 | `1. 项目` |
| 无序列表 | `- 项目` |
| 引用 | `> 引用内容` |

不支持：`#` 标题语法（用 header 替代）、表格、HTML 标签。

### header 颜色模板

根据内容类型选择：

| 场景 | template 值 |
|------|------------|
| 普通摘要 | `blue` |
| 警告/重要 | `orange` |
| 成功/完成 | `green` |
| 错误 | `red` |
| 中性 | `grey` |

---

## 示例

**输入（原始内容）：**

```json
{
  "title": "今日 AI 摘要",
  "body": "## 要闻\n\n**GPT-5 发布**：OpenAI 今日发布...\n\n**开源动态**：Llama 4 正式...\n\n[查看完整报告](https://example.com)"
}
```

**输出（飞书 payload）：**

```json
{
  "msg_type": "interactive",
  "card": {
    "header": {
      "title": { "tag": "plain_text", "content": "今日 AI 摘要" },
      "template": "blue"
    },
    "elements": [
      {
        "tag": "div",
        "text": {
          "tag": "lark_md",
          "content": "**GPT-5 发布**：OpenAI 今日发布..."
        }
      },
      { "tag": "hr" },
      {
        "tag": "div",
        "text": {
          "tag": "lark_md",
          "content": "**开源动态**：Llama 4 正式..."
        }
      },
      { "tag": "hr" },
      {
        "tag": "div",
        "text": {
          "tag": "lark_md",
          "content": "[查看完整报告](https://example.com)"
        }
      }
    ]
  }
}
```

---

## 限制与注意事项

- 单条卡片消息无硬性字符限制，但建议单个 `div` 内容不超过 3000 字符
- 内容过长时，拆分为多个 `div` element，而非多条消息
- 不支持附件（飞书机器人 Webhook 不支持文件上传）
- `header.template` 颜色在飞书暗色模式下可能显示不同
