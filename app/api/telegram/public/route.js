import { NextResponse } from 'next/server';
import { getCompanyData, saveInquiry } from '../../../../lib/data';
import {
  getPricingModel,
  formatEtb,
  calculatePackageTotal,
  calculateSelectionTotal,
} from '../../../../lib/pricing';
import {
  verifyWebhookSecret,
  sendMessage,
  editMessageText,
  answerCallbackQuery,
  escapeHtml,
} from '../../../../lib/telegram';

export const dynamic = 'force-dynamic';

function getToken() {
  return process.env.TELEGRAM_PUBLIC_BOT_TOKEN || '';
}

function getContactUsername(company) {
  return company?.channels?.telegram?.username || 'ROHAD_59';
}

function buildLangKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: 'English 🇬🇧', callback_data: 'pub:lang:en' },
        { text: 'አማርኛ 🇪🇹', callback_data: 'pub:lang:am' },
      ],
    ],
  };
}

function buildPackagesMessage(pm, lang, company) {
  const isAm = lang === 'am';
  const contact = getContactUsername(company);
  const lines = [
    isAm
      ? '<b>ROHA Dev — የሬስቶራንት ድረ-ገጽ እና QR ሜኑ ፓኬጆች</b>'
      : '<b>ROHA Dev — Restaurant Website & QR Menu Packages</b>',
    '',
  ];

  for (const pkg of pm.packages) {
    const total = calculatePackageTotal(pm, pkg);
    const name = isAm ? pkg.nameAm : pkg.nameEn;
    const ideal = isAm ? pkg.idealForAm : pkg.idealForEn;
    const turn = isAm ? pkg.turnaroundAm : pkg.turnaroundEn;
    lines.push(
      `<b>📦 ${escapeHtml(name)}</b>`,
      `💰 <b>${formatEtb(total)}</b>  •  ⏱ ${escapeHtml(turn)}`,
      `<i>${escapeHtml(ideal)}</i>`,
      ''
    );
  }

  lines.push(
    isAm
      ? 'ዝርዝሩን ለማየት፣ ነገሮችን ለመቀነስ/ለመጨመር ወይም ለማዘዝ ከታች ያለውን ቁልፍ ይጫኑ።'
      : 'Tap a package below to see details, customize items, or place an order.'
  );

  const buttons = pm.packages.map((pkg) => [
    {
      text: `${isAm ? pkg.nameAm : pkg.nameEn} — ${formatEtb(calculatePackageTotal(pm, pkg))}`,
      callback_data: `pub:pkg:${lang}:${pkg.shortCode}`,
    },
  ]);
  buttons.push([
    {
      text: isAm ? '💬 ቀጥታ አግኙን (@' + contact + ')' : '💬 Contact Us (@' + contact + ')',
      url: `https://t.me/${contact}`,
    },
    { text: isAm ? '🌐 English' : '🌐 አማርኛ', callback_data: `pub:lang:${isAm ? 'en' : 'am'}` },
  ]);

  return { text: lines.join('\n'), replyMarkup: { inline_keyboard: buttons } };
}

function buildPackageDetailMessage(pm, lang, shortCode, company) {
  const isAm = lang === 'am';
  const pkg = pm.packages.find((p) => p.shortCode === shortCode);
  if (!pkg) return null;
  const contact = getContactUsername(company);
  const total = calculatePackageTotal(pm, pkg);
  const includedSet = new Set(pkg.itemIds || []);

  const lines = [
    `<b>📦 ${escapeHtml(isAm ? pkg.nameAm : pkg.nameEn)}</b>`,
    `💰 <b>${isAm ? 'ጠቅላላ ዋጋ' : 'Total Price'}:</b> <code>${formatEtb(total)}</code>`,
    `⏱ <b>${isAm ? 'የሚፈጀው ጊዜ' : 'Turnaround'}:</b> ${escapeHtml(isAm ? pkg.turnaroundAm : pkg.turnaroundEn)}`,
    '',
    `<b>${isAm ? 'የተካተቱት:' : 'Included:'}</b>`,
  ];

  for (const item of pm.items) {
    if (!includedSet.has(item.id)) continue;
    const label = isAm ? item.nameAm : item.nameEn;
    if (item.isPerUnit) {
      lines.push(`✅ ${escapeHtml(label)} (${pkg.qrStandQty} ${isAm ? 'ፍሬ' : 'pcs'})`);
    } else {
      lines.push(`✅ ${escapeHtml(label)}`);
    }
  }

  return {
    text: lines.join('\n'),
    replyMarkup: {
      inline_keyboard: [
        [
          {
            text: isAm ? '🛠️ ፓኬጁን አስተካክል (Customize)' : '🛠️ Customize / Remove Items',
            callback_data: `pub:cust:${lang}:${pkg.shortCode}:${encodeSelection(pm, pkg.itemIds, pkg.qrStandQty)}`,
          },
        ],
        [
          {
            text: isAm ? '📝 ይህን ፓኬጅ እዘዝ' : '📝 Order This Package',
            callback_data: `pub:ord:${lang}:${pkg.shortCode}:${encodeSelection(pm, pkg.itemIds, pkg.qrStandQty)}`,
          },
        ],
        [
          {
            text: isAm ? '💬 በቴሌግራም አግኙን' : '💬 Chat on Telegram',
            url: `https://t.me/${contact}`,
          },
          { text: isAm ? '⬅️ ተመለስ' : '⬅️ Back', callback_data: `pub:lang:${lang}` },
        ],
      ],
    },
  };
}

// Compact bitmask encoding so callback_data stays well under Telegram's 64-byte limit
function encodeSelection(pm, itemIds, qrQty) {
  let mask = 0;
  pm.items.forEach((item, idx) => {
    if (itemIds.includes(item.id)) mask |= 1 << idx;
  });
  return `${mask.toString(36)}.${Math.max(0, Math.min(99, Number(qrQty) || 0))}`;
}

function decodeSelection(pm, encoded) {
  const [maskStr, qtyStr] = String(encoded || '0.0').split('.');
  const mask = parseInt(maskStr, 36) || 0;
  const qrQty = Math.max(0, Math.min(99, parseInt(qtyStr, 10) || 0));
  const itemIds = [];
  pm.items.forEach((item, idx) => {
    if ((mask & (1 << idx)) !== 0) itemIds.push(item.id);
  });
  return { itemIds, qrQty };
}

function buildCustomizeMessage(pm, lang, shortCode, itemIds, qrQty) {
  const isAm = lang === 'am';
  const pkg = pm.packages.find((p) => p.shortCode === shortCode) || pm.packages[0];
  const total = calculateSelectionTotal(pm, itemIds, qrQty);
  const idSet = new Set(itemIds);

  const lines = [
    `<b>🛠️ ${isAm ? 'የራስዎን ፓኬጅ ይስሩ' : 'Customize Your Setup'} — ${escapeHtml(isAm ? pkg.nameAm : pkg.nameEn)}</b>`,
    `💰 <b>${isAm ? 'አሁን ያለው ዋጋ' : 'Live Total'}:</b> <code>${formatEtb(total)}</code>`,
    '',
    isAm
      ? 'የማይፈልጉትን ነገር በመጫን ዋጋውን ይቀንሱ፣ ወይም የሚፈልጉትን ይጨምሩ:'
      : 'Tap any item to add or remove it — price updates instantly:',
  ];

  const rows = [];
  pm.items.forEach((item) => {
    if (item.isPerUnit) return; // handled with -5 / +5 row below
    const on = idSet.has(item.id);
    const nextIds = on ? itemIds.filter((x) => x !== item.id) : toggleWithRules(pm, itemIds, item);
    const enc = encodeSelection(pm, nextIds, qrQty);
    const shortName = (isAm ? item.nameAm : item.nameEn).split(' (')[0];
    rows.push([
      {
        text: `${on ? '✅' : '⬜'} ${shortName} (${item.unitPrice.toLocaleString('en-US')})`,
        callback_data: `pub:cust:${lang}:${pkg.shortCode}:${enc}`,
      },
    ]);
  });

  const qrItem = pm.items.find((i) => i.isPerUnit);
  if (qrItem) {
    const minusQty = Math.max(0, qrQty - 5);
    const plusQty = Math.min(95, qrQty + 5);
    const ensureQr = (q) => {
      const base = itemIds.filter((x) => x !== qrItem.id);
      return q > 0 ? [...base, qrItem.id] : base;
    };
    rows.push([
      {
        text: '➖ 5 QR',
        callback_data: `pub:cust:${lang}:${pkg.shortCode}:${encodeSelection(pm, ensureQr(minusQty), minusQty)}`,
      },
      {
        text: `QR: ${qrQty} pcs`,
        callback_data: 'pub:noop',
      },
      {
        text: '➕ 5 QR',
        callback_data: `pub:cust:${lang}:${pkg.shortCode}:${encodeSelection(pm, ensureQr(plusQty), plusQty)}`,
      },
    ]);
  }

  rows.push([
    {
      text: isAm ? `📝 ይህን እዘዝ (${formatEtb(total)})` : `📝 Order This (${formatEtb(total)})`,
      callback_data: `pub:ord:${lang}:${pkg.shortCode}:${encodeSelection(pm, itemIds, qrQty)}`,
    },
  ]);
  rows.push([
    { text: isAm ? '⬅️ ፓኬጆች' : '⬅️ All Packages', callback_data: `pub:lang:${lang}` },
  ]);

  return { text: lines.join('\n'), replyMarkup: { inline_keyboard: rows } };
}

function toggleWithRules(pm, itemIds, item) {
  let next = [...itemIds];
  if (item.group === 'language' || item.group === 'core') {
    const groupIds = new Set(pm.items.filter((i) => i.group === item.group).map((i) => i.id));
    next = next.filter((id) => !groupIds.has(id));
  }
  next.push(item.id);
  return next;
}

export async function POST(request) {
  const token = getToken();
  if (!token) {
    return NextResponse.json({ ok: false, error: 'TELEGRAM_PUBLIC_BOT_TOKEN not configured' }, { status: 503 });
  }
  if (!verifyWebhookSecret(request, 'TELEGRAM_PUBLIC_WEBHOOK_SECRET')) {
    return NextResponse.json({ ok: false, error: 'Invalid webhook secret' }, { status: 403 });
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  try {
    const callback = update.callback_query;
    const message = update.message;
    const chatId = callback?.message?.chat?.id || message?.chat?.id;
    const from = callback?.from || message?.from;
    if (!chatId) return NextResponse.json({ ok: true });

    const companyData = await getCompanyData();
    const pm = getPricingModel(companyData);
    const company = companyData?.company || {};

    if (callback) {
      const data = callback.data || '';
      const msgId = callback.message?.message_id;

      if (data === 'pub:noop') {
        await answerCallbackQuery(token, callback.id);
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:lang:')) {
        const lang = data.split(':')[2] === 'am' ? 'am' : 'en';
        const view = buildPackagesMessage(pm, lang, company);
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:pkg:')) {
        const [, , lang, shortCode] = data.split(':');
        const view = buildPackageDetailMessage(pm, lang, shortCode, company);
        await answerCallbackQuery(token, callback.id);
        if (view) {
          await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        }
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:cust:')) {
        const [, , lang, shortCode, encoded] = data.split(':');
        const { itemIds, qrQty } = decodeSelection(pm, encoded);
        const view = buildCustomizeMessage(pm, lang, shortCode, itemIds, qrQty);
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:ord:')) {
        const [, , lang, shortCode, encoded] = data.split(':');
        const isAm = lang === 'am';
        const pkg = pm.packages.find((p) => p.shortCode === shortCode);
        const { itemIds, qrQty } = decodeSelection(pm, encoded);
        const total = calculateSelectionTotal(pm, itemIds, qrQty);
        const selectedLabels = pm.items
          .filter((i) => itemIds.includes(i.id))
          .map((i) => (i.isPerUnit ? `${i.nameEn} (${qrQty} pcs)` : i.nameEn));

        const clientName = [from?.first_name, from?.last_name].filter(Boolean).join(' ') || 'Telegram User';
        const handle = from?.username ? `@${from.username}` : `Telegram ID: ${from?.id}`;

        await answerCallbackQuery(token, callback.id);
        await sendMessage(
          token,
          chatId,
          isAm
            ? `📝 <b>የትዕዛዝ ጥያቄ — ${escapeHtml(pkg?.nameAm || 'Custom')}</b>\nዋጋ: <code>${formatEtb(total)}</code>\n\nእባክዎ ለዚህ መልእክት <b>የሬስቶራንትዎን ስም እና ስልክ ቁጥር</b> ይላኩ።\n[ORDER:${shortCode}:${encoded}]`
            : `📝 <b>Order Request — ${escapeHtml(pkg?.nameEn || 'Custom')}</b>\nEstimated Total: <code>${formatEtb(total)}</code>\n\nPlease reply to this message with your <b>Restaurant Name & Phone Number</b> so our team can reach out.\n[ORDER:${shortCode}:${encoded}]`,
          { replyMarkup: { force_reply: true, selective: true } }
        );

        // Also store initial interest if user ignores reply? No—wait for reply to keep inbox clean.
        void clientName;
        void handle;
        void selectedLabels;
        return NextResponse.json({ ok: true });
      }

      await answerCallbackQuery(token, callback.id);
      return NextResponse.json({ ok: true });
    }

    // Handle order force-reply submission
    if (message?.reply_to_message?.text) {
      const orderMatch = message.reply_to_message.text.match(/\[ORDER:([a-z0-9]+):([a-z0-9.]+)\]/i);
      if (orderMatch) {
        const [, shortCode, encoded] = orderMatch;
        const pkg = pm.packages.find((p) => p.shortCode === shortCode);
        const { itemIds, qrQty } = decodeSelection(pm, encoded);
        const total = calculateSelectionTotal(pm, itemIds, qrQty);
        const selectedLabels = pm.items
          .filter((i) => itemIds.includes(i.id))
          .map((i) => (i.isPerUnit ? `${i.nameEn} (${qrQty} pcs)` : i.nameEn));

        const clientName = [from?.first_name, from?.last_name].filter(Boolean).join(' ') || 'Telegram Client';
        const handle = from?.username ? `@${from.username}` : `Telegram ID: ${from?.id}`;
        const contact = getContactUsername(company);

        await saveInquiry({
          source: 'telegram-public-bot',
          name: clientName,
          phone: handle,
          projectName: pkg?.nameEn || 'Custom Restaurant Package',
          estimatedBudget: formatEtb(total),
          message: `Client details: ${message.text}\nSelected items: ${selectedLabels.join(', ')}`,
        });

        await sendMessage(
          token,
          chatId,
          `✅ <b>Thank you! / እናመሰግናለን!</b>\n\nYour inquiry for <b>${escapeHtml(pkg?.nameEn || 'Custom Setup')}</b> (<code>${formatEtb(total)}</code>) has been saved.\n\nOur team will contact you soon, or message us directly at @${escapeHtml(contact)}.`,
          { replyMarkup: buildLangKeyboard() }
        );
        return NextResponse.json({ ok: true });
      }
    }

    // Default /start welcome with language picker
    await sendMessage(
      token,
      chatId,
      '👋 <b>Welcome to ROHA Dev! / እንኳን ወደ ROHA Dev በደህና መጡ!</b>\n\nPlease choose your language / እባክዎ ቋንቋ ይምረጡ:',
      { replyMarkup: buildLangKeyboard() }
    );
  } catch (err) {
    console.error('Public bot webhook error:', err);
  }

  return NextResponse.json({ ok: true });
}
