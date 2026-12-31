import { NextResponse } from 'next/server';
import { getCompanyData, saveInquiry } from '../../../../lib/data';
import {
  getPricingModel,
  formatEtb,
  calculatePackageTotal,
} from '../../../../lib/pricing';
import {
  verifyWebhookSecret,
  getOrderAlertTargets,
  sendMessage,
  editMessageText,
  answerCallbackQuery,
  escapeHtml,
} from '../../../../lib/telegram';

export const dynamic = 'force-dynamic';

function getToken() {
  return process.env.TELEGRAM_PUBLIC_BOT_TOKEN || '';
}

function getContactInfo(company) {
  return {
    username: company?.channels?.telegram?.username || 'ROHAD_59',
    phone: company?.phone || '+251 980717219',
    siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || 'https://main-website-portfolio-sandy.vercel.app').replace(/\/$/, ''),
  };
}

function buildWelcomeView() {
  const text = [
    '👋 <b>Welcome to ROHA Dev!</b>',
    '<b>እንኳን ወደ ROHA Dev በደህና መጡ!</b>',
    '',
    'We build fast restaurant websites, QR digital menus, table booking, and ordering systems across Ethiopia.',
    '<i>ፈጣን የሬስቶራንት ድረ-ገጾችን እና የQR ዲጂታል ሜኑዎችን እንገነባለን።</i>',
    '',
    'Please choose your language / እባክዎ ቋንቋ ይምረጡ:',
  ].join('\n');

  return {
    text,
    replyMarkup: {
      inline_keyboard: [
        [
          { text: 'English 🇬🇧', callback_data: 'pub:lang:en' },
          { text: 'አማርኛ 🇪🇹', callback_data: 'pub:lang:am' },
        ],
      ],
    },
  };
}

function buildPackagePickerView(pm, lang, company) {
  const isAm = lang === 'am';
  const contact = getContactInfo(company);

  const text = isAm
    ? [
        '<b>📦 የሬስቶራንት ድረ-ገጽ ፓኬጆች</b>',
        '',
        'ዝርዝሩን እና ዋጋውን ለማየት ከታች ያለውን ፓኬጅ ይምረጡ:',
      ].join('\n')
    : [
        '<b>📦 Restaurant Website Packages</b>',
        '',
        'Choose a package type below to see everything included and its price:',
      ].join('\n');

  const buttons = pm.packages.map((pkg) => {
    const total = calculatePackageTotal(pm, pkg);
    const label = `${isAm ? pkg.nameAm : pkg.nameEn} — ${formatEtb(total)}`;
    return [{ text: label, callback_data: `pub:pkg:${lang}:${pkg.shortCode}` }];
  });

  buttons.push([
    {
      text: isAm ? `💬 ቀጥታ አግኙን` : '💬 Contact Us',
      url: `https://t.me/${contact.username}`,
    },
    {
      text: isAm ? '🌐 English' : '🌐 አማርኛ',
      callback_data: `pub:lang:${isAm ? 'en' : 'am'}`,
    },
  ]);

  return { text, replyMarkup: { inline_keyboard: buttons } };
}

function buildPackageDetailView(pm, lang, shortCode, company) {
  const isAm = lang === 'am';
  const pkg = pm.packages.find((p) => p.shortCode === shortCode);
  if (!pkg) return null;
  const contact = getContactInfo(company);
  const total = calculatePackageTotal(pm, pkg);
  const includedSet = new Set(pkg.itemIds || []);

  const lines = [
    `<b>📦 ${escapeHtml(isAm ? pkg.nameAm : pkg.nameEn)}</b>`,
    `<i>${escapeHtml(isAm ? pkg.idealForAm : pkg.idealForEn)}</i>`,
    '',
    `💰 <b>${isAm ? 'ጠቅላላ ዋጋ' : 'Package Price'}:</b> <code>${formatEtb(total)}</code>`,
    `⏱ <b>${isAm ? 'የሚፈጀው ጊዜ' : 'Delivery Time'}:</b> ${escapeHtml(isAm ? pkg.turnaroundAm : pkg.turnaroundEn)}`,
    '',
    `<b>${isAm ? 'በዚህ ፓኬጅ ውስጥ የተካተቱት:' : "What's Included:"}</b>`,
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
            text: isAm ? '📝 ይህን ፓኬጅ እዘዝ' : '📝 Order This Package',
            callback_data: `pub:ord:${lang}:${pkg.shortCode}`,
          },
        ],
        [
          {
            text: isAm ? `💬 በቴሌግራም አግኙን (@${contact.username})` : `💬 Contact Us (@${contact.username})`,
            url: `https://t.me/${contact.username}`,
          },
        ],
        [
          {
            text: isAm ? '⬅️ ወደ ፓኬጆች ተመለስ' : '⬅️ Back to Packages',
            callback_data: `pub:lang:${lang}`,
          },
        ],
      ],
    },
  };
}

function encodeName(name) {
  return Buffer.from(String(name || '').slice(0, 80), 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function decodeName(encoded) {
  try {
    const padded = String(encoded || '').replace(/-/g, '+').replace(/_/g, '/');
    return Buffer.from(padded, 'base64').toString('utf-8');
  } catch {
    return 'Restaurant';
  }
}

function generateOrderRef() {
  return `RD-${Math.floor(1000 + Math.random() * 9000)}`;
}

async function notifyOrderGroup({
  orderRef,
  clientName,
  telegramHandle,
  restaurantName,
  phone,
  pkgName,
  total,
  turnaround,
  items,
  siteUrl,
}) {
  const adminToken = process.env.TELEGRAM_ADMIN_BOT_TOKEN || '';
  const targets = getOrderAlertTargets();
  if (!adminToken || targets.length === 0) return;

  const msg = [
    `🔔 <b>NEW ORDER — ${escapeHtml(orderRef)}</b>`,
    `<i>Submitted via Public Telegram Bot</i>`,
    '',
    `🏪 <b>Restaurant:</b> ${escapeHtml(restaurantName)}`,
    `📞 <b>Phone:</b> <code>${escapeHtml(phone)}</code>`,
    `👤 <b>Telegram:</b> ${escapeHtml(clientName)} (${escapeHtml(telegramHandle)})`,
    '',
    `📦 <b>Package:</b> ${escapeHtml(pkgName)}`,
    `💰 <b>Price:</b> <code>${formatEtb(total)}</code>`,
    `⏱ <b>Turnaround:</b> ${escapeHtml(turnaround)}`,
    '',
    '<b>Included:</b>',
    ...items.map((it) => `  • ${escapeHtml(it)}`),
  ].join('\n');

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: '📥 Open Inquiries Panel', url: `${siteUrl}/admin/inquiries` },
      ],
    ],
  };

  for (const targetId of targets) {
    try {
      await sendMessage(adminToken, targetId, msg, { replyMarkup });
    } catch (err) {
      console.error(`Failed to notify target ${targetId}:`, err);
    }
  }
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
    const contact = getContactInfo(company);

    // --- Handle Inline Buttons ---
    if (callback) {
      const data = callback.data || '';
      const msgId = callback.message?.message_id;

      if (data === 'pub:home') {
        const view = buildWelcomeView();
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:lang:')) {
        const lang = data.split(':')[2] === 'am' ? 'am' : 'en';
        const view = buildPackagePickerView(pm, lang, company);
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:pkg:')) {
        const [, , lang, shortCode] = data.split(':');
        const view = buildPackageDetailView(pm, lang, shortCode, company);
        await answerCallbackQuery(token, callback.id);
        if (view) {
          await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        }
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:ord:')) {
        const [, , lang, shortCode] = data.split(':');
        const isAm = lang === 'am';
        const pkg = pm.packages.find((p) => p.shortCode === shortCode);
        if (!pkg) {
          await answerCallbackQuery(token, callback.id, 'Package not found');
          return NextResponse.json({ ok: true });
        }
        const total = calculatePackageTotal(pm, pkg);
        await answerCallbackQuery(token, callback.id);

        // Step 1 of 2: Restaurant Name
        await sendMessage(
          token,
          chatId,
          isAm
            ? `📝 <b>ትዕዛዝ — ${escapeHtml(pkg.nameAm)}</b> (${formatEtb(total)})\n\n<b>ደረጃ 1/2:</b> እባክዎ የሬስቶራንትዎን ወይም የካፌዎን <b>ስም</b> ይጻፉ:\n[ORD_NAME:${shortCode}:${lang}]`
            : `📝 <b>Order — ${escapeHtml(pkg.nameEn)}</b> (${formatEtb(total)})\n\n<b>Step 1/2:</b> Please reply with your <b>Restaurant or Café Name</b>:\n[ORD_NAME:${shortCode}:${lang}]`,
          { replyMarkup: { force_reply: true, selective: true } }
        );
        return NextResponse.json({ ok: true });
      }

      await answerCallbackQuery(token, callback.id);
      return NextResponse.json({ ok: true });
    }

    // --- Handle 2-Step Order Force-Reply Flow ---
    if (message?.reply_to_message?.text) {
      const promptText = message.reply_to_message.text;
      const step1Match = promptText.match(/\[ORD_NAME:([a-z0-9]+):(en|am)\]/i);
      const step2Match = promptText.match(/\[ORD_PHONE:([a-z0-9]+):(en|am):([A-Za-z0-9_-]+)\]/i);

      if (step1Match) {
        const [, shortCode, lang] = step1Match;
        const isAm = lang === 'am';
        const restaurantName = (message.text || '').trim();
        if (restaurantName.length < 2) {
          await sendMessage(
            token,
            chatId,
            isAm
              ? `⚠️ እባክዎ ትክክለኛ የሬስቶራንት ስም ይጻፉ:\n[ORD_NAME:${shortCode}:${lang}]`
              : `⚠️ Please enter a valid restaurant or café name:\n[ORD_NAME:${shortCode}:${lang}]`,
            { replyMarkup: { force_reply: true, selective: true } }
          );
          return NextResponse.json({ ok: true });
        }

        const encodedName = encodeName(restaurantName);
        await sendMessage(
          token,
          chatId,
          isAm
            ? `✅ ሬስቶራንት: <b>${escapeHtml(restaurantName)}</b>\n\n<b>ደረጃ 2/2:</b> እባክዎ የ<b>ስልክ ቁጥርዎን</b> ይጻፉ (ምሳሌ: <code>0911223344</code>):\n[ORD_PHONE:${shortCode}:${lang}:${encodedName}]`
            : `✅ Restaurant: <b>${escapeHtml(restaurantName)}</b>\n\n<b>Step 2/2:</b> Now please reply with your <b>Phone Number</b> (e.g. <code>0911223344</code>):\n[ORD_PHONE:${shortCode}:${lang}:${encodedName}]`,
          { replyMarkup: { force_reply: true, selective: true } }
        );
        return NextResponse.json({ ok: true });
      }

      if (step2Match) {
        const [, shortCode, lang, encodedName] = step2Match;
        const isAm = lang === 'am';
        const phone = (message.text || '').trim();
        if (phone.replace(/\D/g, '').length < 9) {
          await sendMessage(
            token,
            chatId,
            isAm
              ? `⚠️ እባክዎ ትክክለኛ ስልክ ቁጥር ይጻፉ (ምሳሌ: <code>0911223344</code>):\n[ORD_PHONE:${shortCode}:${lang}:${encodedName}]`
              : `⚠️ Please enter a valid phone number (e.g. <code>0911223344</code>):\n[ORD_PHONE:${shortCode}:${lang}:${encodedName}]`,
            { replyMarkup: { force_reply: true, selective: true } }
          );
          return NextResponse.json({ ok: true });
        }

        const restaurantName = decodeName(encodedName);
        const pkg = pm.packages.find((p) => p.shortCode === shortCode) || pm.packages[0];
        const total = calculatePackageTotal(pm, pkg);
        const selectedItems = pm.items
          .filter((i) => pkg.itemIds.includes(i.id))
          .map((i) => (i.isPerUnit ? `${i.nameEn} (${pkg.qrStandQty} pcs)` : i.nameEn));

        const clientName = [from?.first_name, from?.last_name].filter(Boolean).join(' ') || 'Telegram Client';
        const telegramHandle = from?.username ? `@${from.username}` : `ID: ${from?.id}`;
        const orderRef = generateOrderRef();

        // Save structured inquiry matching /admin/inquiries schema
        await saveInquiry({
          orderRef,
          source: 'telegram-public-bot',
          name: clientName,
          company: restaurantName,
          phone,
          telegramHandle,
          email: '',
          projectRef: pkg.nameEn,
          budget: formatEtb(total),
          timeline: pkg.turnaroundEn,
          selectedItems,
          message: `Ordered ${pkg.nameEn} via Telegram Public Bot.`,
        });

        // Notify Telegram Order Group (or admin IDs fallback)
        await notifyOrderGroup({
          orderRef,
          clientName,
          telegramHandle,
          restaurantName,
          phone,
          pkgName: pkg.nameEn,
          total,
          turnaround: pkg.turnaroundEn,
          items: selectedItems,
          siteUrl: contact.siteUrl,
        });

        // Clean Thank-You confirmation with NO force_reply prompt
        const confirmText = isAm
          ? [
              '✅ <b>እናመሰግናለን! ትዕዛዝዎ በተሳካ ሁኔታ ተመዝግቧል።</b>',
              '',
              `🆔 <b>መለያ ቁጥር:</b> <code>${orderRef}</code>`,
              `🏪 <b>ሬስቶራንት:</b> ${escapeHtml(restaurantName)}`,
              `📞 <b>ስልክ:</b> <code>${escapeHtml(phone)}</code>`,
              `📦 <b>ፓኬጅ:</b> ${escapeHtml(pkg.nameAm)}`,
              `💰 <b>ዋጋ:</b> <code>${formatEtb(total)}</code>`,
              `⏱ <b>የሚፈጀው ጊዜ:</b> ${escapeHtml(pkg.turnaroundAm)}`,
              '',
              '<b>ቀጣይ እርምጃ:</b> ቡድናችን በቅርብ ሰዓት ውስጥ ይደውልልዎታል ወይም በቴሌግራም ያገኝዎታል።',
              '',
              `📞 ስልክ: <code>${escapeHtml(contact.phone)}</code>`,
              `💬 ቴሌግራም: @${escapeHtml(contact.username)}`,
              `🌐 ${escapeHtml(contact.siteUrl)}`,
            ].join('\n')
          : [
              '✅ <b>Thank you! Your order request is confirmed.</b>',
              '',
              `🆔 <b>Order Ref:</b> <code>${orderRef}</code>`,
              `🏪 <b>Restaurant:</b> ${escapeHtml(restaurantName)}`,
              `📞 <b>Phone:</b> <code>${escapeHtml(phone)}</code>`,
              `📦 <b>Package:</b> ${escapeHtml(pkg.nameEn)}`,
              `💰 <b>Total Price:</b> <code>${formatEtb(total)}</code>`,
              `⏱ <b>Estimated Delivery:</b> ${escapeHtml(pkg.turnaroundEn)}`,
              '',
              '<b>Next Step:</b> Our team will call or message you shortly to confirm details and get started.',
              '',
              `📞 Phone: <code>${escapeHtml(contact.phone)}</code>`,
              `💬 Telegram: @${escapeHtml(contact.username)}`,
              `🌐 ${escapeHtml(contact.siteUrl)}`,
            ].join('\n');

        await sendMessage(token, chatId, confirmText, {
          replyMarkup: {
            inline_keyboard: [
              [
                {
                  text: isAm ? `💬 ቀጥታ አግኙን (@${contact.username})` : `💬 Message @${contact.username}`,
                  url: `https://t.me/${contact.username}`,
                },
              ],
              [
                { text: isAm ? '🌐 ድረ-ገጽ ይጎብኙ' : '🌐 Visit Website', url: contact.siteUrl },
                { text: isAm ? '📦 ፓኬጆችን ይመልከቱ' : '📦 View Packages', callback_data: `pub:lang:${lang}` },
              ],
            ],
          },
        });
        return NextResponse.json({ ok: true });
      }
    }

    // Default /start welcome
    const view = buildWelcomeView();
    await sendMessage(token, chatId, view.text, { replyMarkup: view.replyMarkup });
  } catch (err) {
    console.error('Public bot webhook error:', err);
  }

  return NextResponse.json({ ok: true });
}
