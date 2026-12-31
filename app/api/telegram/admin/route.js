import { NextResponse } from 'next/server';
import { getCompanyData, saveCompanyData } from '../../../../lib/data';
import {
  getPricingModel,
  formatEtb,
  calculatePackageTotal,
  calculateSelectionTotal,
  syncPricingPackagesWithModel,
  applyItemPriceUpdate,
  applyPackageItemToggle,
  applyPackageQrQtyUpdate,
  toggleShowPricesOnWebsite,
  saveQuotePreset,
  deleteQuotePreset,
} from '../../../../lib/pricing';
import {
  isAuthorizedAdmin,
  verifyWebhookSecret,
  sendMessage,
  editMessageText,
  answerCallbackQuery,
  sendChatAction,
  sendDocumentBuffer,
  escapeHtml,
  formatActorName,
  parseNumberInput,
} from '../../../../lib/telegram';
import { buildPricingWorkbookBuffer } from '../../../../lib/pricingExcel';

export const dynamic = 'force-dynamic';
const DIVIDER = '────────────────────';

function getToken() {
  return process.env.TELEGRAM_ADMIN_BOT_TOKEN || '';
}

function mainMenuKeyboard(showPrices) {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://main-website-portfolio-sandy.vercel.app').replace(/\/$/, '');
  return {
    inline_keyboard: [
      [
        { text: '✨ Open Admin App', web_app: { url: `${siteUrl}/tg-admin` } },
      ],
      [
        { text: '📋 View Packages', callback_data: 'adm:view_pkgs' },
        { text: '🧮 Build Quote', callback_data: 'adm:calc:0.0' },
      ],
      [
        { text: '📊 All 12 Items', callback_data: 'adm:prices' },
        { text: '✏️ Edit Item Price', callback_data: 'adm:edit_list' },
      ],
      [
        { text: '📦 Edit Packages', callback_data: 'adm:pkgs' },
        { text: '💾 Saved Presets', callback_data: 'adm:presets' },
      ],
      [
        {
          text: showPrices ? '👁 Site Prices: ON' : '🙈 Site Prices: OFF',
          callback_data: 'adm:toggle_vis',
        },
        { text: '📥 Export Excel', callback_data: 'adm:export' },
      ],
      [{ text: '🕒 Change Log', callback_data: 'adm:log' }],
    ],
  };
}

// Compact bitmask encoder for stateless calculator callback_data (< 64 bytes)
function encodeSelection(pm, itemIds = [], qrQty = 0) {
  let mask = 0;
  pm.items.forEach((item, idx) => {
    if (itemIds.includes(item.id)) mask |= 1 << idx;
  });
  return `${mask.toString(36)}.${Math.max(0, Math.min(999, Number(qrQty) || 0))}`;
}

function decodeSelection(pm, encoded) {
  const [maskStr, qtyStr] = String(encoded || '0.0').split('.');
  const mask = parseInt(maskStr, 36) || 0;
  const qrQty = Math.max(0, Math.min(999, parseInt(qtyStr, 10) || 0));
  const itemIds = [];
  pm.items.forEach((item, idx) => {
    if ((mask & (1 << idx)) !== 0) itemIds.push(item.id);
  });
  return { itemIds, qrQty };
}

function toggleItemWithRules(pm, itemIds, item) {
  let next = [...itemIds];
  if (next.includes(item.id)) {
    return next.filter((id) => id !== item.id);
  }
  if (item.group === 'language' || item.group === 'core') {
    const sameGroup = new Set(pm.items.filter((i) => i.group === item.group).map((i) => i.id));
    next = next.filter((id) => !sameGroup.has(id));
  }
  next.push(item.id);
  return next;
}

function formatPricesOverview(pm) {
  const lines = [
    '<b>ROHA Dev  ·  12 Modular Item Prices</b>',
    `<i>Website prices: ${pm.showPricesOnWebsite ? 'SHOWN' : 'HIDDEN'}</i>`,
    DIVIDER,
    `<blockquote expandable>${pm.items
      .map((item) => {
        const suffix = item.isPerUnit ? ` / ${item.unitLabel || 'pc'}` : '';
        return `<b>${item.num}.</b> ${escapeHtml(item.nameEn)} — <code>${formatEtb(item.unitPrice)}${suffix}</code>`;
      })
      .join('\n')}</blockquote>`,
    '',
    '<b>Live Package Totals</b>',
    `<blockquote>${pm.packages
      .map((pkg) => `• <b>${escapeHtml(pkg.nameEn)}:</b> <code>${formatEtb(calculatePackageTotal(pm, pkg))}</code> <i>(${pkg.qrStandQty} QR)</i>`)
      .join('\n')}</blockquote>`,
  ];
  return lines.join('\n');
}

function formatViewPackagesSummary(pm) {
  const lines = [
    '<b>ROHA Dev  ·  Package List</b>',
    `<i>Website prices: ${pm.showPricesOnWebsite ? 'SHOWN' : 'HIDDEN'}</i>`,
    DIVIDER,
  ];
  for (const pkg of pm.packages) {
    const total = calculatePackageTotal(pm, pkg);
    const set = new Set(pkg.itemIds || []);
    const itemLines = [];
    for (const item of pm.items) {
      if (!set.has(item.id)) continue;
      if (item.isPerUnit) {
        itemLines.push(`• ${escapeHtml(item.nameEn)} × ${pkg.qrStandQty} — <code>${formatEtb(item.unitPrice * pkg.qrStandQty)}</code>`);
      } else {
        itemLines.push(`• ${escapeHtml(item.nameEn)} — <code>${formatEtb(item.unitPrice)}</code>`);
      }
    }
    lines.push(
      `<b>${escapeHtml(pkg.nameEn)}</b>  ·  <code>${formatEtb(total)}</code>`,
      `<i>${escapeHtml(pkg.turnaroundEn)} · ${escapeHtml(pkg.idealForEn)}</i>`,
      `<blockquote expandable>${itemLines.join('\n')}</blockquote>`,
      ''
    );
  }
  return lines.join('\n');
}

function buildCalculatorView(pm, itemIds, qrQty) {
  const total = calculateSelectionTotal(pm, itemIds, qrQty);
  const idSet = new Set(itemIds);
  const selectedLines = [];

  for (const item of pm.items) {
    if (!idSet.has(item.id)) continue;
    if (item.isPerUnit) {
      if (qrQty > 0) {
        selectedLines.push(`• ${escapeHtml(item.nameEn.split(' (')[0])} × ${qrQty} — <code>${formatEtb(item.unitPrice * qrQty)}</code>`);
      }
    } else {
      selectedLines.push(`• ${escapeHtml(item.nameEn.split(' (')[0])} — <code>${formatEtb(item.unitPrice)}</code>`);
    }
  }

  const encCurrent = encodeSelection(pm, itemIds, qrQty);
  const text = [
    '<b>🧮 Interactive Price Calculator</b>',
    `<b>Live Total:</b> <code>${formatEtb(total)}</code>`,
    '',
    selectedLines.length > 0 ? selectedLines.join('\n') : '<i>No items selected yet. Tap items below to build a custom quote.</i>',
  ].join('\n');

  const rows = [];

  // Quick start from existing package presets
  rows.push(
    pm.packages.map((pkg) => ({
      text: `⚡ ${pkg.nameEn.split(' ')[0]}`,
      callback_data: `adm:calc:${encodeSelection(pm, pkg.itemIds, pkg.qrStandQty)}`,
    }))
  );

  // Toggle buttons for items #1–#11 (2 per row)
  const nonUnitItems = pm.items.filter((i) => !i.isPerUnit);
  for (let i = 0; i < nonUnitItems.length; i += 2) {
    const pair = nonUnitItems.slice(i, i + 2).map((item) => {
      const on = idSet.has(item.id);
      const nextIds = toggleItemWithRules(pm, itemIds, item);
      const enc = encodeSelection(pm, nextIds, qrQty);
      const shortName = item.nameEn.split(' (')[0].replace('Simple ', '').replace(' website', '').replace(' option', '');
      return {
        text: `${on ? '✅' : '⬜'} ${item.num}. ${shortName}`,
        callback_data: `adm:calc:${enc}`,
      };
    });
    rows.push(pair);
  }

  // QR stand quantity controls
  const qrItem = pm.items.find((i) => i.isPerUnit);
  if (qrItem) {
    const makeQr = (q) => {
      const clamped = Math.max(0, Math.min(200, q));
      const base = itemIds.filter((x) => x !== qrItem.id);
      return encodeSelection(pm, clamped > 0 ? [...base, qrItem.id] : base, clamped);
    };
    rows.push([
      { text: '-5', callback_data: `adm:calc:${makeQr(qrQty - 5)}` },
      { text: '-1', callback_data: `adm:calc:${makeQr(qrQty - 1)}` },
      { text: `QR: ${qrQty} pcs`, callback_data: 'adm:noop' },
      { text: '+1', callback_data: `adm:calc:${makeQr(qrQty + 1)}` },
      { text: '+5', callback_data: `adm:calc:${makeQr(qrQty + 5)}` },
    ]);
  }

  // Actions: Copy Summary, Save Preset, Reset, Menu
  rows.push([
    { text: '📋 Copy Quote', callback_data: `adm:qcopy:${encCurrent}` },
    { text: '💾 Save Preset', callback_data: `adm:qsave:${encCurrent}` },
  ]);
  rows.push([
    { text: '🔄 Clear', callback_data: 'adm:calc:0.0' },
    { text: '⬅️ Menu', callback_data: 'adm:home' },
  ]);

  return { text, replyMarkup: { inline_keyboard: rows } };
}

function buildCopyableQuoteText(pm, itemIds, qrQty) {
  const total = calculateSelectionTotal(pm, itemIds, qrQty);
  const idSet = new Set(itemIds);
  const lines = [
    '<b>ROHA Dev — Custom Website Quote</b>',
    '',
    '<b>Selected Items:</b>',
  ];
  for (const item of pm.items) {
    if (!idSet.has(item.id)) continue;
    if (item.isPerUnit) {
      if (qrQty > 0) {
        lines.push(`✅ ${escapeHtml(item.nameEn)} × ${qrQty} pcs — <b>${formatEtb(item.unitPrice * qrQty)}</b>`);
      }
    } else {
      lines.push(`✅ ${escapeHtml(item.nameEn)} — <b>${formatEtb(item.unitPrice)}</b>`);
    }
  }
  lines.push(
    '',
    `💰 <b>Total Price:</b> <code>${formatEtb(total)}</code>`,
    '',
    '📞 Phone: <code>+251 980717219</code>',
    '💬 Telegram: @ROHAD_59',
    '🌐 https://main-website-portfolio-sandy.vercel.app'
  );
  return lines.join('\n');
}

function buildEditItemsKeyboard(pm) {
  const rows = [];
  for (let i = 0; i < pm.items.length; i += 2) {
    const pair = pm.items.slice(i, i + 2).map((item) => ({
      text: `${item.num}. ${item.nameEn.split(' (')[0]} (${item.unitPrice.toLocaleString('en-US')})`,
      callback_data: `adm:edit:${item.id}`,
    }));
    rows.push(pair);
  }
  rows.push([{ text: '⬅️ Back to Menu', callback_data: 'adm:home' }]);
  return { inline_keyboard: rows };
}

function buildPackagesKeyboard(pm) {
  const rows = pm.packages.map((pkg) => [
    {
      text: `✏️ ${pkg.nameEn} — ${formatEtb(calculatePackageTotal(pm, pkg))}`,
      callback_data: `adm:pkg:${pkg.id}`,
    },
  ]);
  rows.push([{ text: '⬅️ Back to Menu', callback_data: 'adm:home' }]);
  return { inline_keyboard: rows };
}

function buildPackageDetailTextAndKeyboard(pm, pkgId) {
  const pkg = pm.packages.find((p) => p.id === pkgId);
  if (!pkg) return null;
  const total = calculatePackageTotal(pm, pkg);
  const includedSet = new Set(pkg.itemIds || []);

  const text = [
    `<b>📦 Edit: ${escapeHtml(pkg.nameEn)}</b>`,
    `<b>Current Total:</b> <code>${formatEtb(total)}</code>`,
    `<b>QR Stands Included:</b> <code>${pkg.qrStandQty} pcs</code>`,
    '',
    'Tap any item below to toggle ON/OFF inside this package:',
  ].join('\n');

  const rows = pm.items.map((item) => {
    const on = includedSet.has(item.id);
    const label = `${on ? '✅' : '⬜'} ${item.num}. ${item.nameEn.split(' (')[0]} (${item.unitPrice.toLocaleString('en-US')}${item.isPerUnit ? '/pc' : ''})`;
    return [{ text: label, callback_data: `adm:tog:${pkg.shortCode}:${item.id}` }];
  });

  rows.push([
    { text: `🔢 Change QR Qty (now ${pkg.qrStandQty})`, callback_data: `adm:qr:${pkg.shortCode}` },
  ]);
  rows.push([
    { text: '⬅️ All Packages', callback_data: 'adm:pkgs' },
    { text: '🏠 Menu', callback_data: 'adm:home' },
  ]);

  return { text, replyMarkup: { inline_keyboard: rows } };
}

function buildPresetsView(pm) {
  const presets = pm.presets || [];
  if (presets.length === 0) {
    return {
      text: '<b>💾 Saved Quote Presets</b>\n\nNo saved presets yet. Open <b>🧮 Build Quote</b>, select items, and tap <b>💾 Save Preset</b>.',
      replyMarkup: {
        inline_keyboard: [
          [{ text: '🧮 Build Quote', callback_data: 'adm:calc:0.0' }],
          [{ text: '⬅️ Back to Menu', callback_data: 'adm:home' }],
        ],
      },
    };
  }

  const lines = ['<b>💾 Saved Quote Presets</b>', 'Tap a preset to load it in the calculator:', ''];
  const rows = [];
  for (const p of presets) {
    const total = calculateSelectionTotal(pm, p.itemIds, p.qrStandQty);
    const enc = encodeSelection(pm, p.itemIds, p.qrStandQty);
    lines.push(`• <b>${escapeHtml(p.name)}</b> — <code>${formatEtb(total)}</code> <i>(by ${escapeHtml(p.createdBy)})</i>`);
    rows.push([
      { text: `📂 ${p.name} (${formatEtb(total)})`, callback_data: `adm:calc:${enc}` },
      { text: '🗑', callback_data: `adm:pdel:${p.id}` },
    ]);
  }
  rows.push([
    { text: '🧮 Build Quote', callback_data: 'adm:calc:0.0' },
    { text: '⬅️ Menu', callback_data: 'adm:home' },
  ]);
  return { text: lines.join('\n'), replyMarkup: { inline_keyboard: rows } };
}

async function persistModel(companyData, nextModel) {
  const nextData = {
    ...companyData,
    pricingModel: nextModel,
    pricingPackages: syncPricingPackagesWithModel(companyData.pricingPackages || [], nextModel),
  };
  await saveCompanyData(nextData);
  return nextData;
}

async function sendExcelExport(token, chatId, pm) {
  await sendChatAction(token, chatId, 'upload_document');
  const buffer = await buildPricingWorkbookBuffer(pm);
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `ROHA_Dev_Pricing_${dateTag}.xlsx`;
  await sendDocumentBuffer(
    token,
    chatId,
    buffer,
    filename,
    `<b>Live Pricing Export</b> (${dateTag})\nSynced with website & both bots.`
  );
}

export async function POST(request) {
  const token = getToken();
  if (!token) {
    return NextResponse.json({ ok: false, error: 'TELEGRAM_ADMIN_BOT_TOKEN not configured' }, { status: 503 });
  }
  if (!verifyWebhookSecret(request, 'TELEGRAM_ADMIN_WEBHOOK_SECRET')) {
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
    const from = callback?.from || message?.from;
    const chatId = callback?.message?.chat?.id || message?.chat?.id;
    const userId = from?.id;

    if (!chatId || !userId) {
      return NextResponse.json({ ok: true });
    }

    // Helpful /chatid command (works in groups for authorized admins)
    const rawText = (message?.text || '').trim();
    const rawCmd = rawText.split(/\s+/)[0].toLowerCase().split('@')[0];
    if (rawCmd === '/chatid' && isAuthorizedAdmin(userId)) {
      await sendMessage(
        token,
        chatId,
        `🆔 <b>Chat ID:</b> <code>${chatId}</code>\n<b>Your User ID:</b> <code>${userId}</code>\n\nCopy the Chat ID above into Vercel as <code>TELEGRAM_ORDER_GROUP_ID</code> to receive new order alerts here.`
      );
      return NextResponse.json({ ok: true });
    }

    // Strict multi-admin allowlist check
    if (!isAuthorizedAdmin(userId)) {
      if (callback) {
        await answerCallbackQuery(token, callback.id, 'Unauthorized.', true);
      } else if (message?.chat?.type === 'private') {
        await sendMessage(
          token,
          chatId,
          `⛔ Access denied.\nYour Telegram User ID is: <code>${userId}</code>\nAsk the team owner to add it to <code>TELEGRAM_ADMIN_IDS</code> if you need access.`
        );
      }
      return NextResponse.json({ ok: true });
    }

    const actor = { id: userId, name: formatActorName(from) };
    const companyData = await getCompanyData();
    const pm = getPricingModel(companyData);

    // --- Handle Callback Buttons ---
    if (callback) {
      const data = callback.data || '';
      const msgId = callback.message?.message_id;

      if (data === 'adm:noop') {
        await answerCallbackQuery(token, callback.id);
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:home') {
        await answerCallbackQuery(token, callback.id);
        await editMessageText(
          token,
          chatId,
          msgId,
          '<b>ROHA Dev — Private Pricing Admin</b>\nChoose an action below:',
          { replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite) }
        );
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:view_pkgs') {
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, formatViewPackagesSummary(pm), {
          replyMarkup: {
            inline_keyboard: [
              [
                { text: '📦 Edit Packages', callback_data: 'adm:pkgs' },
                { text: '🧮 Build Quote', callback_data: 'adm:calc:0.0' },
              ],
              [{ text: '⬅️ Back to Menu', callback_data: 'adm:home' }],
            ],
          },
        });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:calc:')) {
        const encoded = data.replace('adm:calc:', '');
        const { itemIds, qrQty } = decodeSelection(pm, encoded);
        const view = buildCalculatorView(pm, itemIds, qrQty);
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:qcopy:')) {
        const encoded = data.replace('adm:qcopy:', '');
        const { itemIds, qrQty } = decodeSelection(pm, encoded);
        await answerCallbackQuery(token, callback.id, 'Quote ready to forward!');
        await sendMessage(token, chatId, buildCopyableQuoteText(pm, itemIds, qrQty), {
          replyMarkup: {
            inline_keyboard: [
              [
                { text: '🧮 Back to Calculator', callback_data: `adm:calc:${encoded}` },
                { text: '🏠 Menu', callback_data: 'adm:home' },
              ],
            ],
          },
        });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:qsave:')) {
        const encoded = data.replace('adm:qsave:', '');
        const { itemIds, qrQty } = decodeSelection(pm, encoded);
        const total = calculateSelectionTotal(pm, itemIds, qrQty);
        await answerCallbackQuery(token, callback.id);
        await sendMessage(
          token,
          chatId,
          `💾 <b>Save Quote Preset</b>\nEstimated Total: <code>${formatEtb(total)}</code>\n\nReply to this message with a short name for this preset (e.g. <i>Bole Cafe Promo</i>).\n[PRESET:${encoded}]`,
          { replyMarkup: { force_reply: true, selective: true } }
        );
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:presets') {
        const view = buildPresetsView(pm);
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:pdel:')) {
        const presetId = data.replace('adm:pdel:', '');
        const res = deleteQuotePreset(pm, presetId);
        await persistModel(companyData, res.model);
        await answerCallbackQuery(token, callback.id, 'Preset deleted');
        const view = buildPresetsView(res.model);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:prices') {
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, formatPricesOverview(pm), {
          replyMarkup: {
            inline_keyboard: [
              [
                { text: '✏️ Edit Item', callback_data: 'adm:edit_list' },
                { text: '📥 Export Excel', callback_data: 'adm:export' },
              ],
              [{ text: '⬅️ Back to Menu', callback_data: 'adm:home' }],
            ],
          },
        });
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:edit_list') {
        await answerCallbackQuery(token, callback.id);
        await editMessageText(
          token,
          chatId,
          msgId,
          '<b>Select an item to update its unit price (ETB):</b>',
          { replyMarkup: buildEditItemsKeyboard(pm) }
        );
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:edit:')) {
        const itemId = data.replace('adm:edit:', '');
        const item = pm.items.find((i) => i.id === itemId);
        await answerCallbackQuery(token, callback.id);
        if (!item) return NextResponse.json({ ok: true });

        await sendMessage(
          token,
          chatId,
          `✏️ <b>Edit #${item.num} ${escapeHtml(item.nameEn)}</b>\nCurrent price: <code>${formatEtb(item.unitPrice)}</code>\n\nReply to this message with the new price in ETB (numbers only).\n[EDIT:${item.id}]`,
          { replyMarkup: { force_reply: true, selective: true } }
        );
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:cfm:')) {
        const [, , itemId, priceStr] = data.split(':');
        const newPrice = Number(priceStr);
        const result = applyItemPriceUpdate(pm, itemId, newPrice, actor);
        if (!result) {
          await answerCallbackQuery(token, callback.id, 'Invalid update.', true);
          return NextResponse.json({ ok: true });
        }
        await persistModel(companyData, result.model);
        await answerCallbackQuery(token, callback.id, 'Saved & synced live!');

        const lines = [
          `✅ <b>Updated #${result.item.num} ${escapeHtml(result.item.nameEn)}</b>`,
          `<code>${formatEtb(result.oldPrice)}</code> → <code>${formatEtb(result.newPrice)}</code>`,
          `<i>By ${escapeHtml(actor.name)} • Synced to website & public bot</i>`,
          '',
          '<b>Updated Package Totals:</b>',
        ];
        for (const pkg of result.model.packages) {
          lines.push(`• <b>${escapeHtml(pkg.nameEn)}:</b> <code>${formatEtb(result.afterTotals[pkg.id])}</code>`);
        }
        await editMessageText(token, chatId, msgId, lines.join('\n'), {
          replyMarkup: mainMenuKeyboard(result.model.showPricesOnWebsite),
        });
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:cancel') {
        await answerCallbackQuery(token, callback.id, 'Cancelled');
        await editMessageText(token, chatId, msgId, '❌ Price update cancelled. No changes were saved.', {
          replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite),
        });
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:pkgs') {
        await answerCallbackQuery(token, callback.id);
        await editMessageText(
          token,
          chatId,
          msgId,
          '<b>Select a package to manage its included items & QR stand qty:</b>',
          { replyMarkup: buildPackagesKeyboard(pm) }
        );
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:pkg:')) {
        const pkgId = data.replace('adm:pkg:', '');
        const view = buildPackageDetailTextAndKeyboard(pm, pkgId);
        await answerCallbackQuery(token, callback.id);
        if (view) {
          await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        }
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:tog:')) {
        const [, , shortCode, itemId] = data.split(':');
        const pkg = pm.packages.find((p) => p.shortCode === shortCode);
        if (!pkg) {
          await answerCallbackQuery(token, callback.id, 'Package not found');
          return NextResponse.json({ ok: true });
        }
        const res = applyPackageItemToggle(pm, pkg.id, itemId, actor);
        if (!res) {
          await answerCallbackQuery(token, callback.id, 'Update failed');
          return NextResponse.json({ ok: true });
        }
        await persistModel(companyData, res.model);
        await answerCallbackQuery(
          token,
          callback.id,
          `${res.enabled ? 'Added' : 'Removed'} • ${formatEtb(res.afterTotal)}`
        );
        const view = buildPackageDetailTextAndKeyboard(res.model, pkg.id);
        if (view) {
          await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        }
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('adm:qr:')) {
        const shortCode = data.replace('adm:qr:', '');
        const pkg = pm.packages.find((p) => p.shortCode === shortCode);
        await answerCallbackQuery(token, callback.id);
        if (!pkg) return NextResponse.json({ ok: true });
        await sendMessage(
          token,
          chatId,
          `🔢 <b>Update QR Stand Quantity — ${escapeHtml(pkg.nameEn)}</b>\nCurrent: <code>${pkg.qrStandQty} pcs</code>\n\nReply to this message with the new quantity (e.g. 5, 10, 15).\n[QRQTY:${pkg.id}]`,
          { replyMarkup: { force_reply: true, selective: true } }
        );
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:toggle_vis') {
        const res = toggleShowPricesOnWebsite(pm, actor);
        await persistModel(companyData, res.model);
        await answerCallbackQuery(
          token,
          callback.id,
          res.showPricesOnWebsite ? 'Website prices are now SHOWN' : 'Website prices are now HIDDEN'
        );
        await editMessageText(token, chatId, msgId, formatPricesOverview(res.model), {
          replyMarkup: mainMenuKeyboard(res.showPricesOnWebsite),
        });
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:log') {
        await answerCallbackQuery(token, callback.id);
        const hist = (pm.history || []).slice(0, 10);
        const text =
          hist.length === 0
            ? '<b>🕒 Price Change Log</b>\n\nNo changes recorded yet.'
            : [
                '<b>🕒 Recent Price Changes</b>',
                '',
                ...hist.map(
                  (h) =>
                    `• <b>${escapeHtml(h.targetLabel)}</b>\n  <code>${escapeHtml(h.oldValue)}</code> → <code>${escapeHtml(h.newValue)}</code> <i>by ${escapeHtml(h.actorName)} (${(h.at || '').slice(0, 10)})</i>`
                ),
              ].join('\n');
        await editMessageText(token, chatId, msgId, text, {
          replyMarkup: { inline_keyboard: [[{ text: '⬅️ Back to Menu', callback_data: 'adm:home' }]] },
        });
        return NextResponse.json({ ok: true });
      }

      if (data === 'adm:export') {
        await answerCallbackQuery(token, callback.id, 'Generating Excel...');
        await sendExcelExport(token, chatId, pm);
        return NextResponse.json({ ok: true });
      }

      await answerCallbackQuery(token, callback.id);
      return NextResponse.json({ ok: true });
    }

    // --- Handle Replies to Force-Reply Prompts ---
    if (message?.reply_to_message?.text) {
      const promptText = message.reply_to_message.text;
      const editMatch = promptText.match(/\[EDIT:([a-z0-9_]+)\]/i);
      const qrMatch = promptText.match(/\[QRQTY:([a-z0-9-]+)\]/i);
      const presetMatch = promptText.match(/\[PRESET:([a-z0-9.]+)\]/i);

      if (presetMatch) {
        const encoded = presetMatch[1];
        const { itemIds, qrQty } = decodeSelection(pm, encoded);
        const name = (message.text || '').trim();
        if (!name) {
          await sendMessage(token, chatId, '⚠️ Please send a valid preset name.');
          return NextResponse.json({ ok: true });
        }
        const res = saveQuotePreset(pm, { name, itemIds, qrStandQty: qrQty }, actor);
        await persistModel(companyData, res.model);
        const total = calculateSelectionTotal(res.model, itemIds, qrQty);
        await sendMessage(
          token,
          chatId,
          `✅ <b>Preset Saved:</b> ${escapeHtml(res.preset.name)}\nTotal: <code>${formatEtb(total)}</code>`,
          { replyMarkup: mainMenuKeyboard(res.model.showPricesOnWebsite) }
        );
        return NextResponse.json({ ok: true });
      }

      if (editMatch) {
        const itemId = editMatch[1];
        const newPrice = parseNumberInput(message.text);
        if (!Number.isFinite(newPrice) || newPrice < 0) {
          await sendMessage(
            token,
            chatId,
            '⚠️ Please reply with a valid non-negative number in ETB (e.g. <code>12000</code>).'
          );
          return NextResponse.json({ ok: true });
        }
        const preview = applyItemPriceUpdate(pm, itemId, newPrice, actor);
        if (!preview) {
          await sendMessage(token, chatId, '⚠️ Item not found.');
          return NextResponse.json({ ok: true });
        }

        const lines = [
          '<b>Confirm Price Change</b>',
          `Item: <b>#${preview.item.num} ${escapeHtml(preview.item.nameEn)}</b>`,
          `Change: <code>${formatEtb(preview.oldPrice)}</code> → <code>${formatEtb(preview.newPrice)}</code>`,
          '',
          '<b>Impact on Package Totals:</b>',
        ];
        for (const pkg of preview.model.packages) {
          const b = preview.beforeTotals[pkg.id];
          const a = preview.afterTotals[pkg.id];
          const arrow = b === a ? '<i>(unchanged)</i>' : `→ <code>${formatEtb(a)}</code>`;
          lines.push(`• ${escapeHtml(pkg.nameEn)}: <code>${formatEtb(b)}</code> ${arrow}`);
        }
        await sendMessage(token, chatId, lines.join('\n'), {
          replyMarkup: {
            inline_keyboard: [
              [
                { text: '✅ Confirm & Sync Live', callback_data: `adm:cfm:${itemId}:${preview.newPrice}` },
                { text: '❌ Cancel', callback_data: 'adm:cancel' },
              ],
            ],
          },
        });
        return NextResponse.json({ ok: true });
      }

      if (qrMatch) {
        const pkgId = qrMatch[1];
        const newQty = parseNumberInput(message.text);
        if (!Number.isFinite(newQty) || newQty < 0 || newQty > 500) {
          await sendMessage(token, chatId, '⚠️ Please enter a valid quantity between 0 and 500.');
          return NextResponse.json({ ok: true });
        }
        const res = applyPackageQrQtyUpdate(pm, pkgId, newQty, actor);
        if (!res) {
          await sendMessage(token, chatId, '⚠️ Package not found.');
          return NextResponse.json({ ok: true });
        }
        await persistModel(companyData, res.model);
        await sendMessage(
          token,
          chatId,
          `✅ <b>${escapeHtml(res.pkg.nameEn)}</b> QR stands updated: <code>${res.oldQty}</code> → <code>${res.newQty} pcs</code>\nNew total: <code>${formatEtb(res.afterTotal)}</code>`,
          { replyMarkup: mainMenuKeyboard(res.model.showPricesOnWebsite) }
        );
        return NextResponse.json({ ok: true });
      }
    }

    // --- Handle Slash Commands ---
    if (rawCmd === '/start' && /\binquiries\b/i.test(rawText)) {
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://main-website-portfolio-sandy.vercel.app').replace(/\/$/, '');
      await sendMessage(
        token,
        chatId,
        '<b>ROHA Dev Admin</b>\nTap below to jump straight to your <b>Inquiries</b> tab inside the Mini App:',
        {
          replyMarkup: {
            inline_keyboard: [
              [{ text: '📥 Open Inquiries Mini App', web_app: { url: `${siteUrl}/tg-admin?tab=inquiries` } }],
              [{ text: '🏠 Main Admin Menu', callback_data: 'adm:home' }],
            ],
          },
        }
      );
      return NextResponse.json({ ok: true });
    }

    if (rawCmd === '/prices') {
      await sendMessage(token, chatId, formatPricesOverview(pm), {
        replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite),
      });
    } else if (rawCmd === '/calc' || rawCmd === '/quote') {
      const view = buildCalculatorView(pm, [], 0);
      await sendMessage(token, chatId, view.text, { replyMarkup: view.replyMarkup });
    } else if (rawCmd === '/packages' || rawCmd === '/viewpkgs') {
      await sendMessage(token, chatId, formatViewPackagesSummary(pm), {
        replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite),
      });
    } else if (rawCmd === '/edit') {
      await sendMessage(token, chatId, '<b>Select an item to update its unit price (ETB):</b>', {
        replyMarkup: buildEditItemsKeyboard(pm),
      });
    } else if (rawCmd === '/pkgs') {
      await sendMessage(token, chatId, '<b>Select a package to manage its included items & QR stand qty:</b>', {
        replyMarkup: buildPackagesKeyboard(pm),
      });
    } else if (rawCmd === '/presets') {
      const view = buildPresetsView(pm);
      await sendMessage(token, chatId, view.text, { replyMarkup: view.replyMarkup });
    } else if (rawCmd === '/export') {
      await sendExcelExport(token, chatId, pm);
    } else if (rawCmd === '/log') {
      const hist = (pm.history || []).slice(0, 10);
      const out =
        hist.length === 0
          ? '<b>🕒 Price Change Log</b>\n\nNo changes recorded yet.'
          : [
              '<b>🕒 Recent Price Changes</b>',
              '',
              ...hist.map(
                (h) =>
                  `• <b>${escapeHtml(h.targetLabel)}</b>: <code>${escapeHtml(h.oldValue)}</code> → <code>${escapeHtml(h.newValue)}</code> <i>(${escapeHtml(h.actorName)})</i>`
              ),
            ].join('\n');
      await sendMessage(token, chatId, out, {
        replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite),
      });
    } else if (message?.chat?.type === 'private') {
      await sendMessage(
        token,
        chatId,
        '<b>ROHA Dev — Private Pricing Admin</b>\n\nCommands:\n/viewpkgs — View all 3 packages + included items\n/calc — Interactive 12-item quote calculator\n/prices — View all 12 unit prices\n/edit — Update any item price\n/pkgs — Toggle items & QR qty per package\n/presets — Load or delete saved quotes\n/export — Download live .xlsx sheet\n/log — Recent price changes\n/chatid — Get group Chat ID for order alerts',
        { replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite) }
      );
    }
  } catch (err) {
    console.error('Admin bot webhook error:', err);
  }

  return NextResponse.json({ ok: true });
}
