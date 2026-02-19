# WhatsApp Adapter

## 接受的 payload 格式

WhatsApp Business API 使用模板消息或自由格式文本消息。

**自由格式文本（推荐用于摘要类内容）：**

```json
{
  "messaging_product": "whatsapp",
  "to": "+8613800138000",
  "type": "text",
  "text": {
    "body": "正文内容（纯文本，支持有限格式）"
  }
}
```

> 注意：`to` 字段由 delivery.js 从 `WHATSAPP_RECIPIENT_PHONE` 自动填入，Agent 生成 payload 时不需要包含。

---

## 原始内容 → WhatsApp payload 转换规则

### 格式

WhatsApp 文本消息支持有限的格式标记：

| 效果 | 语法 |
|------|------|
| 粗体 | `*文字*` |
| 斜体 | `_文字_` |
| 删除线 | `~文字~` |
| 等宽字体 | `` `代码` `` |

不支持：标题、链接文字（只能显示裸 URL）、列表样式、HTML。

### 正文转换

将 `body` 中的 Markdown 转换为 WhatsApp 格式：

- `**粗体**` → `*粗体*`
- `_斜体_` → `_斜体_`（保持不变）
- `# 标题` → `*标题*`（用粗体模拟标题）
- `[文字](url)` → `文字：url`（展开链接）
- `- 列表项` → `• 列表项`（用 bullet 符号）

如有 `title`，在正文开头加：`*{title}*\n\n`

### 长度与分片

- WhatsApp 单条消息限制 **4096 字符**
- `delivery.js` 的 `splitByChars` 会自动分片
- 分片时建议在每片末尾加 `（{n}/{total}）`，但 delivery.js 目前不自动加序号，Agent 可在生成时预先分片并加序号

---

## 示例

**输入（原始内容）：**

```json
{
  "title": "今日摘要",
  "body": "## 要闻\n\n- **AI 新进展**：OpenAI 发布...\n- **开源动态**：Llama 4...\n\n详情：https://example.com"
}
```

**输出（WhatsApp payload）：**

```json
{
  "type": "text",
  "text": {
    "body": "*今日摘要*\n\n*要闻*\n\n• *AI 新进展*：OpenAI 发布...\n• *开源动态*：Llama 4...\n\n详情：https://example.com"
  }
}
```

---

## 限制与注意事项

- 不支持附件（文件发送需要使用 `type: document`，格式不同，需单独处理）
- 裸 URL 会自动生成预览卡片（WhatsApp 行为，无法关闭）
- WhatsApp Business API 需要 Meta 审核，个人号无法使用
- `WHATSAPP_MAX_CHARS` 环境变量可调整分片阈值（默认 4096）
