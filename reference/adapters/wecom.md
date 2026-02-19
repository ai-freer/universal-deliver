# 企业微信 Adapter

## 接受的 payload 格式

企业微信机器人支持文本和 Markdown 两种类型。

**Markdown 消息（推荐）：**

```json
{
  "msgtype": "markdown",
  "markdown": {
    "content": "# 标题\n\n正文内容（支持企微 Markdown）"
  }
}
```

**纯文本消息：**

```json
{
  "msgtype": "text",
  "text": { "content": "纯文本内容" }
}
```

---

## 原始内容 → 企微 payload 转换规则

### 格式选择

- 有结构（标题、列表、链接）→ 用 `markdown` 类型
- 纯文本通知 → 用 `text` 类型

### 正文

`body` 内容放入 `markdown.content`，企微 Markdown 支持的语法：

| 效果 | 语法 |
|------|------|
| 标题 | `# H1`、`## H2`、`### H3` |
| 粗体 | `**文字**` |
| 链接 | `[文字](url)` |
| 引用 | `> 引用` |
| 代码 | `` `代码` `` |
| 颜色文字 | `<font color="warning">文字</font>`（支持 info/warning/comment） |

不支持：斜体、表格、图片、有序/无序列表（用 `-` 可显示但无样式）。

### 长度与分片

- 企微单条消息限制 **2048 bytes**（UTF-8 编码）
- `delivery.js` 的 `splitByBytes` 会自动按字节分片
- Agent 生成 payload 时无需手动分片，但应注意：
  - 分片后每条消息是独立的，没有"续上条"的上下文
  - 建议在每片开头加序号：`（1/3）`、`（2/3）`

### 标题处理

企微 Markdown 没有独立的 title 字段，将 `title` 作为正文第一行：

```
# {title}

{body}
```

---

## 示例

**输入（原始内容）：**

```json
{
  "title": "今日摘要",
  "body": "**要点一**：内容...\n\n**要点二**：内容...\n\n[详情](https://example.com)"
}
```

**输出（企微 payload）：**

```json
{
  "msgtype": "markdown",
  "markdown": {
    "content": "# 今日摘要\n\n**要点一**：内容...\n\n**要点二**：内容...\n\n[详情](https://example.com)"
  }
}
```

若内容超过 2048 bytes，`delivery.js` 自动拆分为多条发送。

---

## 限制与注意事项

- 2048 bytes 是硬限制，超出会报错，delivery.js 已处理自动分片
- 不支持附件
- 企微机器人只能发到群，不能发给个人
- `WECOM_MAX_BYTES` 环境变量可调整分片阈值（默认 2048）
