// Lightweight Telegram Bot API client using native fetch (zero extra dependencies).

const TELEGRAM_API_BASE = 'https://api.telegram.org';

export function getAdminIds() {
  const raw = process.env.TELEGRAM_ADMIN_IDS || '';
  return raw
    .split(',')
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id));
}

export function getOrderAlertTargets() {
  const groupRaw = (process.env.TELEGRAM_ORDER_GROUP_ID || '').trim();
  if (/^-?\d+$/.test(groupRaw)) {
    return [groupRaw];
  }
  return getAdminIds();
}

export function isAuthorizedAdmin(telegramUserId) {
  const allowlist = getAdminIds();
  if (allowlist.length === 0) return false;
  return allowlist.includes(String(telegramUserId));
}

export function verifyWebhookSecret(request, envKey = 'TELEGRAM_WEBHOOK_SECRET') {
  const expected = process.env[envKey] || process.env.TELEGRAM_WEBHOOK_SECRET || '';
  if (!expected) {
    // Allow local dev testing without secret, warn in logs
    if (process.env.NODE_ENV !== 'production') return true;
    return false;
  }
  const received = request.headers.get('x-telegram-bot-api-secret-token') || '';
  return received === expected;
}

export async function callTelegram(token, method, payload = {}) {
  if (!token) throw new Error('Missing Telegram bot token');
  const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    console.error(`Telegram API error (${method}):`, data);
  }
  return data;
}

export async function sendMessage(token, chatId, text, options = {}) {
  return callTelegram(token, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: options.parseMode || 'HTML',
    disable_web_page_preview: options.disablePreview !== false,
    ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
  });
}

export async function editMessageText(token, chatId, messageId, text, options = {}) {
  return callTelegram(token, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: options.parseMode || 'HTML',
    disable_web_page_preview: options.disablePreview !== false,
    ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
  });
}

export async function answerCallbackQuery(token, callbackQueryId, text = '', showAlert = false) {
  return callTelegram(token, 'answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
    show_alert: showAlert,
  });
}

export async function sendChatAction(token, chatId, action = 'typing') {
  return callTelegram(token, 'sendChatAction', {
    chat_id: chatId,
    action,
  });
}

export async function sendDocumentBuffer(token, chatId, buffer, filename, caption = '') {
  if (!token) throw new Error('Missing Telegram bot token');
  const form = new FormData();
  form.append('chat_id', String(chatId));
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  form.append('document', blob, filename);
  if (caption) {
    form.append('caption', caption);
    form.append('parse_mode', 'HTML');
  }

  const res = await fetch(`${TELEGRAM_API_BASE}/bot${token}/sendDocument`, {
    method: 'POST',
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    console.error('Telegram sendDocument error:', data);
  }
  return data;
}

export async function sendPhotoUrl(token, chatId, photoUrl, caption = '', options = {}) {
  return callTelegram(token, 'sendPhoto', {
    chat_id: chatId,
    photo: photoUrl,
    ...(caption ? { caption, parse_mode: options.parseMode || 'HTML' } : {}),
    ...(options.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
  });
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function formatActorName(from) {
  if (!from) return 'Admin';
  if (from.username) return `@${from.username}`;
  return [from.first_name, from.last_name].filter(Boolean).join(' ') || `ID ${from.id}`;
}

export function parseNumberInput(text) {
  if (!text) return NaN;
  const cleaned = String(text).replace(/[,_\s]/g, '').replace(/etb|birr/gi, '').trim();
  if (!/^\d+$/.test(cleaned)) return NaN;
  return parseInt(cleaned, 10);
}
