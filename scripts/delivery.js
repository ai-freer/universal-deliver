/**
 * universal-deliver — core delivery module
 *
 * Supports: Email (Resend/SMTP) / Feishu / DingTalk / WeCom / WhatsApp /
 *           Telegram / Discord / Generic Webhook
 *
 * Interface:
 *   main({ params: { formattedData, channel, config } }) -> Promise<DeliveryResult>
 *
 * CLI:
 *   node scripts/delivery.js --input <file.json> --channel <name> [--dryRun]
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { parseCliArgs } = require('./cli-utils');

// ─── Retry ────────────────────────────────────────────────────────────────────

const DEFAULT_RETRY = { retries: 3, baseDelayMs: 800, maxDelayMs: 5000 };

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function retry(task, options = {}) {
  const { retries, baseDelayMs, maxDelayMs } = { ...DEFAULT_RETRY, ...options };
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try { return await task(attempt); } catch (err) {
      lastError = err;
      if (attempt >= retries) break;
      await sleep(Math.min(baseDelayMs * (2 ** attempt), maxDelayMs));
    }
  }
  throw lastError;
}

function normalizeRetry(config = {}) {
  return {
    retries: Number.isInteger(config.retries) ? config.retries : DEFAULT_RETRY.retries,
    baseDelayMs: Number.isInteger(config.baseDelayMs) ? config.baseDelayMs : DEFAULT_RETRY.baseDelayMs,
    maxDelayMs: Number.isInteger(config.maxDelayMs) ? config.maxDelayMs : DEFAULT_RETRY.maxDelayMs,
  };
}

// ─── HTTP ─────────────────────────────────────────────────────────────────────

async function postJSON(url, body, headers = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const raw = await res.text();
  let parsed;
  try { parsed = raw ? JSON.parse(raw) : null; } catch { parsed = raw; }
  return { ok: res.ok, statusCode: res.status, response: parsed };
}

// ─── Result builder ───────────────────────────────────────────────────────────

function buildResult({ success, channel, statusCode = null, response = null, error = null, details = null }) {
  return {
    success: Boolean(success),
    channel,
    statusCode,
    response,
    error: error ? String(error.message || error) : null,
    details,
  };
}

// ─── Text splitting ───────────────────────────────────────────────────────────

function splitByChars(text, maxChars) {
  const content = String(text || '');
  if (!content || content.length <= maxChars) return content ? [content] : [];
  const lines = content.split('\n');
  const chunks = [];
  let current = '';
  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length <= maxChars) { current = candidate; continue; }
    if (current) chunks.push(current);
    current = '';
    let rest = line;
    while (rest.length > maxChars) { chunks.push(rest.slice(0, maxChars)); rest = rest.slice(maxChars); }
    current = rest;
  }
  if (current) chunks.push(current);
  if (chunks.length <= 1) return chunks;
  const total = chunks.length;
  return chunks.map((c, i) => {
    const suffix = ` (${i + 1}/${total})`;
    return c.length + suffix.length <= maxChars ? `${c}${suffix}` : `${c.slice(0, maxChars - suffix.length)}${suffix}`;
  });
}

function splitByBytes(text, maxBytes) {
  const content = String(text || '');
  if (!content || Buffer.byteLength(content, 'utf8') <= maxBytes) return content ? [content] : [];
  const chars = Array.from(content);
  const chunks = [];
  let current = '';
  for (const ch of chars) {
    const candidate = current + ch;
    if (Buffer.byteLength(candidate, 'utf8') <= maxBytes) { current = candidate; continue; }
    if (current) chunks.push(current);
    current = ch;
  }
  if (current) chunks.push(current);
  if (chunks.length <= 1) return chunks;
  const total = chunks.length;
  return chunks.map((c, i) => {
    const suffix = ` (${i + 1}/${total})`;
    const sb = Buffer.byteLength(suffix, 'utf8');
    if (Buffer.byteLength(c, 'utf8') + sb <= maxBytes) return `${c}${suffix}`;
    let t = c;
    while (t && Buffer.byteLength(t, 'utf8') + sb > maxBytes) t = t.slice(0, -1);
    return `${t}${suffix}`;
  });
}

// ─── Env helpers ──────────────────────────────────────────────────────────────

function str(v) { return v === undefined || v === null ? '' : String(v).trim(); }

function parseBool(v, fallback = false) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') {
    const n = v.trim().toLowerCase();
    if (['1','true','yes','y','on'].includes(n)) return true;
    if (['0','false','no','n','off'].includes(n)) return false;
  }
  return fallback;
}

function parseDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const result = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const sep = t.indexOf('=');
    if (sep <= 0) continue;
    const key = t.slice(0, sep).trim();
    let val = t.slice(sep + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    result[key] = val;
  }
  return result;
}

function loadEnv() {
  for (const f of ['.env', '.env.local']) {
    const parsed = parseDotEnv(path.join(process.cwd(), f));
    for (const [k, v] of Object.entries(parsed)) {
      if (!Object.prototype.hasOwnProperty.call(process.env, k)) process.env[k] = v;
    }
  }
}

function buildConfigFromEnv(channel, env = process.env) {
  const retryBase = {
    retries: parseInt(env.DELIVERY_RETRIES || '', 10) || undefined,
    baseDelayMs: parseInt(env.DEL_DELAY_MS || '', 10) || undefined,
    maxDelayMs: parseInt(env.DELIVERY_MAX_DELAY_MS || '', 10) || undefined,
  };
  if (channel === 'email') return { ...retryBase, mode: str(env.EMAIL_MODE).toLowerCase() || undefined, to: str(env.EMAIL_TO), from: str(env.EMAIL_FROM), resendApiKey: str(env.RESEND_API_KEY), smtpHost: str(env.SMTP_HOST), smtpPort: str(env.SMTP_PORT), smtpSecure: str(env.SMTP_SECURE), smtpUser: str(env.SMTP_USER), smtpPass: str(env.SMTP_PASS) };
  if (channel === 'feishu') return { ...retryBase, webhookUrl: str(env.FEISHU_WEBHOOK_URL), webhookId: str(env.FEISHU_WEBHOOK_ID) };
  if (channel === 'dingtalk') return { ...retryBase, accessToken: str(env.DINGTALK_ACCESS_TOKEN), secret: str(env.DINGTALK_SECRET) };
  if (channel === 'wecom' || channel === 'wechat-work') return { ...retryBase, key: str(env.WECOM_KEY), maxBytes: parseInt(env.WECOM_MAX_BYTES || '', 10) || undefined };
  if (channel === 'whatsapp') return { ...retryBase, accessToken: str(env.WHATSAPP_ACCESS_TOKEN), phoneNumberId: str(env.WHATSAPP_PHONE_NUMBER_ID), recipientPhone: str(env.WHATSAPP_RECIPIENT_PHONE), maxChars: parseInt(env.WHATSAPP_MAX_CHARS || '', 10) || undefined };
  if (channel === 'telegram') return { ...retryBase, botToken: str(env.TELEGRAM_BOT_TOKEN), chatId: str(env.TELEGRAM_CHAT_ID), parseMode: str(env.TELEGRAM_PARSE_MODE) || 'MarkdownV2', maxChars: parseInt(env.TELEGRAM_MAX_CHARS || '', 10) || undefined };
  if (channel === 'discord') return { ...retryBase, webhookUrl: str(env.DISCORD_WEBHOOK_URL), maxChars: parseInt(env.DISCORD_MAX_CHARS || '', 10) || undefined };
  if (channel === 'webhook') return { ...retryBase, url: str(env.WEBHOOK_URL), headers: str(env.WEBHOOK_HEADERS) ? JSON.parse(str(env.WEBHOOK_HEADERS)) : undefined };
  return retryBase;
}

// ─── Email ─────────────────────────────────────────────────────────

function normalizeRecipients(to) {
  if (Array.isArray(to)) return [...new Set(to.map(s => String(s || '').trim()).filter(Boolean))];
  if (typeof to === 'string') return [...new Set(to.split(',').map(s => s.trim()).filter(Boolean))];
  return [];
}

function normalizeEmailConfig(config = {}) {
  return {
    mode: (config.mode || '').toLowerCase(),
    to: normalizeRecipients(config.to),
    from: config.from,
    resendApiKey: config.resendApiKey,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort === undefined ? undefined : Number(config.smtpPort),
    smtpSecure: parseBool(config.smtpSecure, false),
    smtpUser: config.smtpUser,
    smtpPass: config.smtpPass,
  };
}

function detectEmailMode(ec) {
  if (ec.mode === 'resend' || ec.mode === 'smtp') return ec.mode;
  if (ec.resendApiKey) return 'resend';
  if (ec.smtpHost) return 'smtp';
  return null;
}

function ensureEmailPayload(data) {
  if (!data || typeof data !== 'object') throw new Error('Email payload must be an object');
  const subject = String(data.subject || '').trim();
  if (!subject) throw new Error('Missing required config: formattedData.subject');
  const html = typeof data.html === 'string' ? data.html : '';
  const text = typeof data.text === 'string' ? data.text : '';
  if (!html && !text) throw new Error('Email payload requires html or text');
  return { subject, html, text };
}

async function sendEmail(formattedData, config = {}) {
  try {
    const payload = ensureEmailPayload(formattedData);
    const ec = normalizeEmailConfig(config);
    const mode = detectEmailMode(ec);
    if (!mode) throw new Error('Email mode not detected. Provide RESEND_API_KEY or SMTP_HOST');

    if (mode === 'resend') {
      if (!ec.resendApiKey) throw new Error('Missing required config: resendApiKey');
      if (!ec.from) throw new Error('Missing required config: from');
      if (ec.to.length === 0) throw new Error('Missing required config: to');
      const body = { from: ec.from, to: ec.to, subject: payload.subject, html: payload.html || undefined, text: payload.text || undefined };
      if (config.dryRun) return buildResult({ success: true, channel: 'email', response: { dryRun: true, mode: 'resend', payload: body } });
      const res = await retry(async () => {
        const r = await postJSON('https://api.resend.com/emails', body, { Authorization: `Bearer ${ec.resendApiKey}` });
        if (!r.ok) throw new Error(`Resend HTTP ${r.statusCode}`);
        if (!r.response?.id) throw new Error('Resend response missing id');
        return r;
      }, normalizeRetry(config));
      return buildResult({ success: true, channel: 'email', statusCode: res.statusCode, response: res.response, details: { mode: 'resend' } });
    }

    // SMTP
    if (!ec.smtpHost) throw new Error('Missing required config: smtpHost');
    if (!ec.smtpPort) throw new Error('Missing required config: smtpPort');
    if (!ec.smtpUser) throw new Error('Missing required config: smtpUser');
    if (!ec.smtpPass) throw new Error('Missing required config: smtpPass');
    if (!ec.from) throw new Error('Missing required config: from');
    if (ec.to.length === 0) throw new Error('Missing required config: to');
    const message = { from: ec.from, to: ec.to.join(', '), subject: payload.subject, html: payload.html || undefined, text: payload.text || undefined };
    if (config.dryRun) return buildResult({ success: true, channel: 'email', response: { dryRun: true, mode: 'smtp', payload: { transport: { host: ec.smtpHost, port: ec.smtpPort, secure: ec.smtpSecure, user: ec.smtpUser }, message } } });
    let nodemailer;
    try { nodemailer = require('nodemailer'); } catch { throw new Error('SMTP mode requires nodemailer: npm install nodemailer'); }
    const transport = nodemailer.createTransport({ host: ec.smtpHost, port: ec.smtpPort, secure: ec.smtpSecure, auth: { user: ec.smtpUser, pass: ec.smtpPass } });
    const info = await retry(() => transport.sendMail(message), normalizeRetry(config));
    return buildResult({ success: true, channel: 'email', response: { messageId: info.messageId || null, accepted: info.accepted || [], rejected: info.rejected || [] }, details: { mode: 'smtp' } });
  } catch (error) {
    return buildResult({ success: false, channel: 'email', error });
  }
}

// ─── Feishu ───────────────────────────────────────────────────────────────────

async function sendToFeishu(formattedData, config = {}) {
  try {
    const webhookUrl = config.webhookUrl || (config.webhookId ? `https://open.feishu.cn/open-apis/bot/v2/hook/${config.webhookId}` : null);
    if (!webhookUrl) throw new Error('Missing required config: webhookUrl or webhookId');
    if (config.dryRun) return buildResult({ success: true, channel: 'feishu', response: { dryRun: true, webhookUrl, payload: formattedData } });
    const res = await retry(async () => {
      const r = await postJSON(webhookUrl, formattedData);
      if (!r.ok) throw new Error(`Feishu HTTP ${r.statusCode}`);
      if (!(r.response && Number(r.response.code) === 0)) throw new Error(`Feishu response code: ${r.response?.code}`);
      return r;
    }, normalizeRetry(config));
    return buildResult({ success: true, channel: 'feishu', statusCode: res.statusCode, response: res.response });
  } catch (error) {
    return buildResult({ success: false, channel: 'feishu', error });
  }
}

// ─── DingTalk ─────────────────────────────────────────────────────────────────

function buildDingtalkSign(secret, timestamp) {
  const hmac = crypto.createHmac('sha256', secret).update(`${timestamp}\n${secret}`).digest('base64');
  return encodeURIComponent(hmac);
}

async function sendToDingtalk(formattedData, config = {}) {
  try {
    if (!config.accessToken) throw new Error('Missing required config: accessToken');
    const ts = Date.now();
    const sign = config.secret ? `&timestamp=${ts}&sign=${buildDingtalkSign(config.secret, ts)}` : '';
    const url = `https://oapi.dingtalk.com/robot/send?access_token=${encodeURIComponent(config.accessToken)}${sign}`;
    if (config.dryRun) return buildResult({ success: true, channel: 'dingtalk', response: { dryRun: true, url, payload: formattedData } });
    const res = await retry(async () => {
      const r = await postJSON(url, formattedData);
      if (!r.ok) throw new Error(`DingTalk HTTP ${r.statusCode}`);
      if (!(r.response && Number(r.response.errcode) === 0)) throw new Error(`DingTalk errcode: ${r.response?.errcode}`);
      return r;
    }, normalizeRetry(config));
    return buildResult({ success: true, channel: 'dingtalk', statusCode: res.statusCode, response: res.response });
  } catch (error) {
    return buildResult({ success: false, channel: 'dingtalk', error });
  }
}

// ─── WeCom ────────────────────────────────────────────────────────────────────

function resolveWecomMessages(data, maxBytes = 2048) {
  const raw = Array.isArray(data?.messages) && data.messages.length > 0
    ? data.messages.map(m => typeof m === 'string' ? m : m?.text?.content || m?.content || JSON.stringify(m))
    : Array.isArray(data?.chunks) && data.chunks.length > 0
      ? data.chunks
      : [data?.text?.content || data?.content || ''];
  return raw.flatMap(m => splitByBytes(m, maxBytes)).filter(Boolean);
}

async function sendToWecom(formattedData, config = {}) {
  try {
    if (!config.key) throw new Error('Missing required config: key');
    const url = `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=${encodeURIComponent(config.key)}`;
    const messages = resolveWecomMessages(formattedData, config.maxBytes || 2048);
    if (messages.length === 0) throw new Error('WeCom payload is empty');
    if (config.dryRun) return buildResult({ success: true, channel: 'wecom', response: { dryRun: true, url, messages } });
    const details = [];
    for (const message of messages) {
      const res = await retry(async () => {
        const r = await postJSON(url, { msgtype: 'text', text: { content: message } });
        if (!r.ok) throw new Error(`WeCom HTTP ${r.statusCode}`);
        if (!(r.response && Number(r.response.errcode) === 0)) throw new Error(`WeCom errcode: ${r.response?.errcode}`);
        return r;
      }, normalizeRetry(config));
      details.push({ success: true, statusCode: res.statusCode, response: res.response });
    }
    return buildResult({ success: true, channel: 'wecom', statusCode: details.at(-1)?.statusCode || null, response: details.at(-1)?.response || null, details });
  } catch (error) {
    return buildResult({ success: false, channel: 'wecom', error });
  }
}

// ─── WhatsApp ─────────────────────────────────────────────────────────────────

function resolveWhatsAppMessages(data, maxChars = 4096) {
  if (Array.isArray(data?.messages) && data.messages.length > 0) {
    return data.messages.map(m => typeof m === 'string' ? m : m?.text?.body || m?.body || JSON.stringify(m));
  }
  const raw = data?.text?.body || data?.text?.content || data?.content || '';
  return splitByChars(raw, maxChars);
}

async function sendToWhatsApp(formattedData, config = {}) {
  try {
    if (!config.accessToken) throw new Error('Missing required config: accessToken');
    if (!config.phoneNumberId) throw new Error('Missing required config: phoneNumberId');
    if (!config.recipientPhone) throw new Error('Missing required config: recipientPhone');
    const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(config.phoneNumberId)}/messages`;
    const messages = resolveWhatsAppMessages(formattedData, config.maxChars || 4096);
    if (messages.length === 0) throw new Error('WhatsApp payload is empty');
    if (config.dryRun) return buildResult({ success: true, channel: 'whatsapp', response: { dryRun: true, url, messages } });
    const details = [];
    for (const message of messages) {
      const res = await retry(async () => {
        const r = await postJSON(url, { messaging_product: 'whatsapp', recipient_type: 'individual', to: config.recipientPhone, type: 'text', text: { preview_url: true, body: message } }, { Authorization: `Bearer ${config.accessToken}` });
        if (!r.ok) throw new Error(`WhatsApp HTTP ${r.statusCode}`);
        if (!r.response?.messages?.[0]?.id) throw new Error('WhatsApp API did not return message id');
        return r;
      }, normalizeRetry(config));
      details.push({ success: true, statusCode: res.statusCode, response: res.response });
    }
    return buildResult({ success: true, channel: 'whatsapp', statusCode: details.at(-1)?.statusCode || null, response: details.at(-1)?.response || null, details });
  } catch (error) {
    return buildResult({ success: false, channel: 'whatsapp', error });
  }
}

// ─── Telegram ─────────────────────────────────────────────────────────────────

function resolveTelegramText(data) {
  if (typeof data === 'string') return data;
  return data?.text?.body || data?.text?.content || data?.content || data?.text || JSON.stringify(data);
}

async function sendToTelegram(formattedData, config = {}) {
  try {
    if (!config.botToken) throw new Error('Missing required config: botToken');
    if (!config.chatId) throw new Error('Missing required config: chatId');
    const maxChars = config.maxChars || 4096;
    const parseMode = config.parseMode || 'MarkdownV2';
    const rawText = resolveTelegramText(formattedData);
    const messages = splitByChars(rawText, maxChars);
    if (messages.length === 0) throw new Error('Telegram payload is empty');
    const url = `https://api.telegram.org/bot${config.botToken}/sendMessage`;
    if (config.dryRun) return buildResult({ success: true, channel: 'telegram', response: { dryRun: true, url, messages } });
    const details = [];
    for (const text of messages) {
      const res = await retry(async () => {
        const r = await postJSON(url, { chat_id: config.chatId, text, parse_mode: parseMode });
        if (!r.ok) throw new Error(`Telegram HTTP ${r.statusCode}: ${JSON.stringify(r.response)}`);
        return r;
      }, normalizeRetry(config));
      details.push({ success: true, statusCode: res.statusCode, response: res.response });
    }
    return buildResult({ success: true, channel: 'telegram', statusCode: details.at(-1)?.statusCode || null, response: details.at(-1)?.response || null, details });
  } catch (error) {
    return buildResult({ success: false, channel: 'telegram', error });
  }
}

// ─── Discord ──────────────────────────────────────────────────────────────────

function resolveDiscordText(data) {
  if (typeof data === 'string') return data;
  return data?.content || data?.text?.content || data?.text?.body || JSON.stringify(data);
}

async function sendToDiscord(formattedData, config = {}) {
  try {
    if (!config.webhookUrl) throw new Error('Missing required config: webhookUrl');
    const maxChars = config.maxChars || 2000;
    const rawText = resolveDiscordText(formattedData);
    const messages = splitByChars(rawText, maxChars);
    if (messages.length === 0) throw new Error('Discord payload is empty');
    if (config.dryRun) return buildResult({ success: true, channel: 'discord', response: { dryRun: true, webhookUrl: config.webhookUrl, messages } });
    const details = [];
    for (const content of messages) {
      const res = await retry(async () => {
        const r = await postJSON(config.webhookUrl, { content });
        // Discord returns 204 No Content on success
        if (!r.ok && r.statusCode !== 204) throw new Error(`Discord HTTP ${r.statusCode}: ${JSON.stringify(r.response)}`);
        return r;
      }, normalizeRetry(config));
      details.push({ success: true, statusCode: res.statusCode, response: res.response });
    }
    return buildResult({ success: true, channel: 'discord', statusCode: details.at(-1)?.statusCode || null, response: details.at(-1)?.response || null, details });
  } catch (error) {
    return buildResult({ success: false, channel: 'discord', error });
  }
}

// ─── Generic Webhook ──────────────────────────────────────────────────────────

async function sendToWebhook(formattedData, config = {}) {
  try {
    if (!config.url) throw new Error('Missing required config: url');
    const headers = config.headers && typeof config.headers === 'object' ? config.headers : {};
    if (config.dryRun) return buildResult({ success: true, channel: 'webhook', response: { dryRun: true, url: config.url, headers, payload: formattedData } });
    const res = await retry(async () => {
      const r = await postJSON(config.url, formattedData, headers);
      if (!r.ok) throw new Error(`Webhook HTTP ${r.statusCode}`);
      return r;
    }, normalizeRetry(config));
    return buildResult({ success: true, channel: 'webhook', statusCode: res.statusCode, response: res.response });
  } catch (error) {
    return buildResult({ success: false, channel: 'webhook', error });
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main({ params }) {
  const { formattedData, channel, config = {} } = params || {};
  if (!formattedData) return buildResult({ success: false, channel: channel || 'unknown', error: new Error('Missing formattedData') });
  switch (channel) {
    case 'email':                return sendEmail(formattedData, config);
    case 'feishu':               return sendToFeishu(formattedData, config);
    case 'dingtalk':             return sendToDingtalk(formattedData, config);
    case 'wecom':
    case 'wechat-work':          return sendToWecom(formattedData, config);
    case 'whatsapp':             return sendToWhatsApp(formattedData, config);
    case 'telegram':             return sendToTelegram(formattedData, config);
    case 'discord':              return sendToDiscord(formattedData, config);
    case 'webhook':              return sendToWebhook(formattedData, config);
    default:
      return buildResult({ success: false, channel: channel || 'unknown', error: new Error(`Unknown channel: ${channel}`) });
  }
}

// ─── CLI ──────────────────────────────────────────────────────────────────────

async function runCli() {
  try {
    loadEnv();
    const args = parseCliArgs(process.argv);
    const input = args.input || args.i;
    const channel = args.channel || args.c;
    if (!input) throw new Error('Missing required argument: --input <formatted-json-file>');
    if (!channel) throw new Error('Missing required argument: --channel <email|feishu|dingtalk|wecom|whatsapp|telegram|discord|webhook>');
    const formattedData = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), input), 'utf8'));
    const config = { ...buildConfigFromEnv(channel), dryRun: Boolean(args.dryRun || args['dry-run']) };
    const result = await main({ params: { formattedData, channel, config } });
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    if (!result.success) process.exitCode = 1;
  } catch (error) {
    process.stderr.write(`${error.message || String(error)}\n`);
    process.exitCode = 1;
  }
}

// ─── Exports ──────────────────────────────────────────────────────────────────

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    main, postJSON, retry, buildConfigFromEnv,
    splitByChars, splitByBytes,
    sendEmail, sendToFeishu, sendToDingtalk, sendToWecom,
    sendToWhatsApp, sendToTelegram, sendToDiscord, sendToWebhook,
  };
}

if (typeof exports !== 'undefined') exports.main = main;
if (require.main === module) runCli();
