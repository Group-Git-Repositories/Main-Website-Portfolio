import { NextResponse } from 'next/server';
import { getCompanyData, saveCompanyData } from '../../../../lib/data';
import {
  getPricingModel,
  formatEtb,
  calculatePackageTotal,
  getPackageTotalsMap,
  syncPricingPackagesWithModel,
  applyItemPriceUpdate,
  applyPackageItemToggle,
  applyPackageQrQtyUpdate,
  toggleShowPricesOnWebsite,
} from '../../../../lib/pricing';
import {
  isAuthorizedAdmin,
  verifyWebhookSecret,
  sendMessage,
  editMessageText,
  answerCallbackQuery,
  sendDocumentBuffer,
  escapeHtml,
  formatActorName,
  parseNumberInput,
} from '../../../../lib/telegram';
import { buildPricingWorkbookBuffer } from '../../../../lib/pricingExcel';

export const dynamic = 'force-dynamic';

function getToken() {
  return process.env.TELEGRAM_ADMIN_BOT_TOKEN || '';
}

function mainMenuKeyboard(showPrices) {
  return {
    inline_keyboard: [
      [
        { text: '📊 View All Prices', callback_data: 'adm:prices' },
        { text: '✏️ Edit Item Price', callback_data: 'adm:edit_list' },
      ],
      [
        { text: '📦 Manage Packages', callback_data: 'adm:pkgs' },
        { text: '📥 Export Excel', callback_data: 'adm:export' },
      ],
      [
        {
          text: showPrices ? '👁 Website Prices: SHOWN' : '🙈 Website Prices: HIDDEN',
          callback_data: 'adm:toggle_vis',
        },
        { text: '🕒 Change Log', callback_data: 'adm:log' },
      ],
    ],
  };
}

function formatPricesOverview(pm) {
  const lines = [
    '<b>ROHA Dev — Modular Pricing Overview</b>',
    `<i>Website prices: ${pm.showPricesOnWebsite ? 'SHOWN ✅' : 'HIDDEN 🙈'}</i>`,
    '',
    '<b>12 Modular Items:</b>',
  ];
  for (const item of pm.items) {
    const suffix = item.isPerUnit ? ` / ${item.unitLabel || 'pc'}` : '';
    lines.push(`<b>${item.num}.</b> ${escapeHtml(item.nameEn)} — <code>${formatEtb(item.unitPrice)}${suffix}</code>`);
  }
  lines.push('', '<b>Live Package Totals:</b>');
  for (const pkg of pm.packages) {
    const total = calculatePackageTotal(pm, pkg);
    lines.push(`• <b>${escapeHtml(pkg.nameEn)}:</b> <code>${formatEtb(total)}</code> <i>(${pkg.qrStandQty} QR stands)</i>`);
  }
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
      text: `${pkg.nameEn} — ${formatEtb(calculatePackageTotal(pm, pkg))}`,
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
    `<b>📦 ${escapeHtml(pkg.nameEn)}</b>`,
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
  const buffer = await buildPricingWorkbookBuffer(pm);
  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `ROHA_Dev_Pricing_${dateTag}.xlsx`;
  await sendDocumentBuffer(
    token,
    chatId,
    buffer,
    filename,
    `📥 <b>Live Pricing Export</b> (${dateTag})\nSynced directly with the website & both bots.`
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

    // Strict multi-admin allowlist check
    if (!isAuthorizedAdmin(userId)) {
      if (callback) {
        await answerCallbackQuery(token, callback.id, 'Unauthorized.', true);
      } else {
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
          `<b>Confirm Price Change</b>`,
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
    const text = (message?.text || '').trim();
    const cmd = text.split(/\s+/)[0].toLowerCase().split('@')[0];

    if (cmd === '/prices') {
      await sendMessage(token, chatId, formatPricesOverview(pm), {
        replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite),
      });
    } else if (cmd === '/edit') {
      await sendMessage(token, chatId, '<b>Select an item to update its unit price (ETB):</b>', {
        replyMarkup: buildEditItemsKeyboard(pm),
      });
    } else if (cmd === '/pkgs' || cmd === '/packages') {
      await sendMessage(token, chatId, '<b>Select a package to manage its included items & QR stand qty:</b>', {
        replyMarkup: buildPackagesKeyboard(pm),
      });
    } else if (cmd === '/export') {
      await sendExcelExport(token, chatId, pm);
    } else if (cmd === '/log') {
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
    } else {
      await sendMessage(
        token,
        chatId,
        '<b>ROHA Dev — Private Pricing Admin</b>\n\nCommands:\n/prices — View all 12 items & totals\n/edit — Update any item price\n/pkgs — Toggle items & QR qty per package\n/export — Download live .xlsx sheet\n/log — Recent price changes',
        { replyMarkup: mainMenuKeyboard(pm.showPricesOnWebsite) }
      );
    }
  } catch (err) {
    console.error('Admin bot webhook error:', err);
  }

  return NextResponse.json({ ok: true });
}
