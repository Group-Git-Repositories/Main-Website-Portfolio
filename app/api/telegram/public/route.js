import { NextResponse } from 'next/server';
import {
  getCompanyData,
  saveInquiry,
  setPendingOrder,
  getPendingOrder,
  clearPendingOrder,
} from '../../../../lib/data';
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
  sendChatAction,
  escapeHtml,
} from '../../../../lib/telegram';

export const dynamic = 'force-dynamic';

const DIVIDER = '────────────────────';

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

function buildWelcomeView(siteUrl) {
  const cleanSiteUrl = (siteUrl || process.env.NEXT_PUBLIC_SITE_URL || 'https://main-website-portfolio-sandy.vercel.app').replace(/\/$/, '');
  const text = [
    '<b>ROHA Dev</b>  ·  Digital Menus & Web Studio',
    DIVIDER,
    '<blockquote>Fast restaurant websites, QR digital menus, table booking, and online ordering built for Ethiopian cafés & restaurants.</blockquote>',
    '<blockquote>ፈጣን የሬስቶራንት ድረ-ገጾችን፣ QR ዲጂታል ሜኑ እና የጠረጴዛ ማስያዣ እንገነባለን።</blockquote>',
    '',
    'Open the visual app or choose your language:',
  ].join('\n');

  return {
    text,
    replyMarkup: {
      inline_keyboard: [
        [
          {
            text: '✨ Open Packages App',
            web_app: { url: `${cleanSiteUrl}/tg-app` },
          },
        ],
        [
          { text: 'English', callback_data: 'pub:lang:en' },
          { text: 'አማርኛ', callback_data: 'pub:lang:am' },
        ],
      ],
    },
  };
}

function buildPackagePickerView(pm, lang, company) {
  const isAm = lang === 'am';
  const contact = getContactInfo(company);

  const lines = [
    isAm ? '<b>ROHA Dev  ·  የሬስቶራንት ፓኬጆች</b>' : '<b>ROHA Dev  ·  Website Packages</b>',
    DIVIDER,
    isAm
      ? '<blockquote>ሁሉም ፓኬጆች ለስልክ ፈጣን (Responsive) እና በቀላሉ የሚስተካከሉ ናቸው። ዝርዝሩን ለማየት አንዱን ይምረጡ።</blockquote>'
      : '<blockquote>Select a package below to inspect everything included, delivery timeline, and pricing.</blockquote>',
  ];

  const buttons = pm.packages.map((pkg) => {
    const total = calculatePackageTotal(pm, pkg);
    const shortName = isAm ? pkg.nameAm : pkg.nameEn.replace(' & Multi-Branch', '');
    return [{ text: `${shortName}  ·  ${formatEtb(total)}`, callback_data: `pub:pkg:${lang}:${pkg.shortCode}` }];
  });

  buttons.push([
    { text: isAm ? 'ቀጥታ አግኙን' : 'Contact Us', url: `https://t.me/${contact.username}` },
    { text: isAm ? 'English' : 'አማርኛ', callback_data: `pub:lang:${isAm ? 'en' : 'am'}` },
  ]);

  return { text: lines.join('\n'), replyMarkup: { inline_keyboard: buttons } };
}

function buildPackageDetailView(pm, lang, shortCode, company) {
  const isAm = lang === 'am';
  const pkg = pm.packages.find((p) => p.shortCode === shortCode);
  if (!pkg) return null;
  const contact = getContactInfo(company);
  const total = calculatePackageTotal(pm, pkg);
  const includedSet = new Set(pkg.itemIds || []);

  const includedLines = [];
  for (const item of pm.items) {
    if (!includedSet.has(item.id)) continue;
    const label = isAm ? item.nameAm : item.nameEn;
    if (item.isPerUnit) {
      includedLines.push(`• ${escapeHtml(label)} (${pkg.qrStandQty} ${isAm ? 'ፍሬ' : 'pcs'})`);
    } else {
      includedLines.push(`• ${escapeHtml(label)}`);
    }
  }

  const text = [
    `<b>${escapeHtml(isAm ? pkg.nameAm : pkg.nameEn)}</b>`,
    `<i>${escapeHtml(isAm ? pkg.idealForAm : pkg.idealForEn)}</i>`,
    DIVIDER,
    `<blockquote><b>${isAm ? 'ጠቅላላ ዋጋ' : 'Package Price'}:</b> <code>${formatEtb(total)}</code>\n<b>${isAm ? 'የሚፈጀው ጊዜ' : 'Delivery'}:</b> ${escapeHtml(isAm ? pkg.turnaroundAm : pkg.turnaroundEn)}</blockquote>`,
    '',
    `<b>${isAm ? 'በፓኬጁ ውስጥ የተካተቱት' : "What's Included"}</b>`,
    `<blockquote expandable>${includedLines.join('\n')}</blockquote>`,
  ].join('\n');

  return {
    text,
    replyMarkup: {
      inline_keyboard: [
        [
          {
            text: isAm ? 'ይህን ፓኬጅ እዘዝ' : 'Order This Package',
            callback_data: `pub:ord:${lang}:${pkg.shortCode}`,
          },
        ],
        [
          { text: isAm ? 'በቴሌግራም አግኙን' : 'Message Team', url: `https://t.me/${contact.username}` },
          { text: isAm ? 'ተመለስ' : 'Back', callback_data: `pub:lang:${lang}` },
        ],
      ],
    },
  };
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
    `<b>NEW ORDER  ·  ${escapeHtml(orderRef)}</b>`,
    '<i>Via Public Telegram Bot</i>',
    DIVIDER,
    `<blockquote><b>Restaurant:</b> ${escapeHtml(restaurantName)}\n<b>Phone:</b> <code>${escapeHtml(phone)}</code>\n<b>Telegram:</b> ${escapeHtml(clientName)} (${escapeHtml(telegramHandle)})</blockquote>`,
    `<blockquote><b>Package:</b> ${escapeHtml(pkgName)}\n<b>Price:</b> <code>${formatEtb(total)}</code>\n<b>Delivery:</b> ${escapeHtml(turnaround)}</blockquote>`,
    `<blockquote expandable><b>Included Items (${items.length})</b>\n${items.map((it) => `• ${escapeHtml(it)}`).join('\n')}</blockquote>`,
  ].join('\n');

  const replyMarkup = {
    inline_keyboard: [
      [
        { text: 'Open Inquiries Panel', url: `${siteUrl}/admin/inquiries` },
        { text: 'Open in Mini App', url: 'https://t.me/unitPriceBot?start=inquiries' },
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
        await clearPendingOrder(chatId);
        const view = buildWelcomeView();
        await answerCallbackQuery(token, callback.id);
        await editMessageText(token, chatId, msgId, view.text, { replyMarkup: view.replyMarkup });
        return NextResponse.json({ ok: true });
      }

      if (data.startsWith('pub:lang:')) {
        await clearPendingOrder(chatId);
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
        await setPendingOrder(chatId, { step: 'name', shortCode, lang });
        await answerCallbackQuery(token, callback.id);

        await sendMessage(
          token,
          chatId,
          isAm
            ? [
                `<b>ትዕዛዝ  ·  ${escapeHtml(pkg.nameAm)}</b>`,
                `<blockquote>ዋጋ: <code>${formatEtb(total)}</code></blockquote>`,
                '',
                '<b>ደረጃ 1/2:</b> እባክዎ የሬስቶራንትዎን ወይም የካፌዎን <b>ስም</b> ይጻፉ።',
                '<i>ለመሰረዝ /cancel ይላኩ።</i>',
              ].join('\n')
            : [
                `<b>Order  ·  ${escapeHtml(pkg.nameEn)}</b>`,
                `<blockquote>Total: <code>${formatEtb(total)}</code></blockquote>`,
                '',
                '<b>Step 1/2:</b> Please send your <b>Restaurant or Café Name</b>.',
                '<i>Send /cancel anytime to stop.</i>',
              ].join('\n'),
          { replyMarkup: { force_reply: true, selective: true } }
        );
        return NextResponse.json({ ok: true });
      }

      await answerCallbackQuery(token, callback.id);
      return NextResponse.json({ ok: true });
    }

    // --- Handle /cancel or /start resetting any pending order ---
    const text = (message?.text || '').trim();
    const lowerCmd = text.split(/\s+/)[0].toLowerCase().split('@')[0];
    if (lowerCmd === '/cancel') {
      await clearPendingOrder(chatId);
      const view = buildWelcomeView();
      await sendMessage(token, chatId, 'Cancelled. Choose a language to browse packages again:', {
        replyMarkup: { remove_keyboard: true },
      });
      await sendMessage(token, chatId, view.text, { replyMarkup: view.replyMarkup });
      return NextResponse.json({ ok: true });
    }

    if (lowerCmd === '/start') {
      await clearPendingOrder(chatId);
      const view = buildWelcomeView();
      await sendMessage(token, chatId, view.text, { replyMarkup: view.replyMarkup });
      return NextResponse.json({ ok: true });
    }

    // --- Handle 2-Step Order Flow (supports 1-tap Contact Button OR manual text) ---
    const pending = await getPendingOrder(chatId);
    if (pending) {
      const isAm = pending.lang === 'am';

      // Step 1: Restaurant Name
      if (pending.step === 'name') {
        const restaurantName = text;
        if (restaurantName.length < 2) {
          await sendMessage(
            token,
            chatId,
            isAm
              ? 'እባክዎ ትክክለኛ የሬስቶራንት ስም ይጻፉ:'
              : 'Please enter a valid restaurant or café name:',
            { replyMarkup: { force_reply: true, selective: true } }
          );
          return NextResponse.json({ ok: true });
        }

        await setPendingOrder(chatId, {
          ...pending,
          step: 'phone',
          restaurantName,
        });

        await sendMessage(
          token,
          chatId,
          isAm
            ? [
                `<blockquote>ሬስቶራንት: <b>${escapeHtml(restaurantName)}</b></blockquote>`,
                '',
                '<b>ደረጃ 2/2:</b> ከታች ያለውን <b>ስልክ ቁጥር አጋራ</b> ቁልፍ ይጫኑ ወይም ቁጥርዎን በቀጥታ ይጻፉ (ምሳሌ: <code>0911223344</code>)።',
              ].join('\n')
            : [
                `<blockquote>Restaurant: <b>${escapeHtml(restaurantName)}</b></blockquote>`,
                '',
                '<b>Step 2/2:</b> Tap <b>Share Phone Number</b> below — or simply type it (e.g. <code>0911223344</code>).',
              ].join('\n'),
          {
            replyMarkup: {
              keyboard: [
                [{ text: isAm ? '📱 ስልክ ቁጥሬን አጋራ' : '📱 Share Phone Number', request_contact: true }],
              ],
              resize_keyboard: true,
              one_time_keyboard: true,
            },
          }
        );
        return NextResponse.json({ ok: true });
      }

      // Step 2: Phone Number (via native Contact share OR manual typing)
      if (pending.step === 'phone') {
        const sharedPhone = message?.contact?.phone_number;
        const rawPhone = (sharedPhone || text || '').trim();
        const digits = rawPhone.replace(/\D/g, '');

        if (digits.length < 9) {
          await sendMessage(
            token,
            chatId,
            isAm
              ? 'እባክዎ ትክክለኛ ስልክ ቁጥር ይላኩ ወይም <b>ስልክ ቁጥሬን አጋራ</b> ቁልፍን ይጫኑ።'
              : 'Please send a valid phone number or tap <b>Share Phone Number</b> below.',
            {
              replyMarkup: {
                keyboard: [
                  [{ text: isAm ? '📱 ስልክ ቁጥሬን አጋራ' : '📱 Share Phone Number', request_contact: true }],
                ],
                resize_keyboard: true,
                one_time_keyboard: true,
              },
            }
          );
          return NextResponse.json({ ok: true });
        }

        const phone = sharedPhone && !rawPhone.startsWith('+') ? `+${rawPhone}` : rawPhone;
        const restaurantName = pending.restaurantName || 'Restaurant';
        const pkg = pm.packages.find((p) => p.shortCode === pending.shortCode) || pm.packages[0];
        const total = calculatePackageTotal(pm, pkg);
        const selectedItems = pm.items
          .filter((i) => pkg.itemIds.includes(i.id))
          .map((i) => (i.isPerUnit ? `${i.nameEn} (${pkg.qrStandQty} pcs)` : i.nameEn));

        const clientName = [from?.first_name, from?.last_name].filter(Boolean).join(' ') || 'Telegram Client';
        const telegramHandle = from?.username ? `@${from.username}` : `ID: ${from?.id}`;
        const orderRef = generateOrderRef();

        await clearPendingOrder(chatId);
        await sendChatAction(token, chatId, 'typing');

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

        // Clear the bottom contact keyboard cleanly first
        await sendMessage(
          token,
          chatId,
          isAm ? 'ትዕዛዝዎ ተመዝግቧል።' : 'Order submitted successfully.',
          { replyMarkup: { remove_keyboard: true } }
        );

        const confirmText = isAm
          ? [
              '<b>እናመሰግናለን — ትዕዛዝዎ ተረጋግጧል</b>',
              DIVIDER,
              `<blockquote><b>መለያ ቁጥር:</b> <code>${orderRef}</code>\n<b>ሬስቶራንት:</b> ${escapeHtml(restaurantName)}\n<b>ስልክ:</b> <code>${escapeHtml(phone)}</code>\n<b>ፓኬጅ:</b> ${escapeHtml(pkg.nameAm)}\n<b>ዋጋ:</b> <code>${formatEtb(total)}</code>\n<b>የሚፈጀው ጊዜ:</b> ${escapeHtml(pkg.turnaroundAm)}</blockquote>`,
              '',
              '<b>ቀጣይ እርምጃ:</b> ቡድናችን በቅርብ ሰዓት ውስጥ ይደውልልዎታል ወይም በቴሌግራም ያገኝዎታል።',
              `ስልክ: <code>${escapeHtml(contact.phone)}</code>  ·  @${escapeHtml(contact.username)}`,
              `${escapeHtml(contact.siteUrl)}`,
            ].join('\n')
          : [
              '<b>Thank You — Order Confirmed</b>',
              DIVIDER,
              `<blockquote><b>Order Ref:</b> <code>${orderRef}</code>\n<b>Restaurant:</b> ${escapeHtml(restaurantName)}\n<b>Phone:</b> <code>${escapeHtml(phone)}</code>\n<b>Package:</b> ${escapeHtml(pkg.nameEn)}\n<b>Total Price:</b> <code>${formatEtb(total)}</code>\n<b>Delivery:</b> ${escapeHtml(pkg.turnaroundEn)}</blockquote>`,
              '',
              '<b>Next Step:</b> Our team will reach out shortly to confirm details and start building.',
              `Phone: <code>${escapeHtml(contact.phone)}</code>  ·  @${escapeHtml(contact.username)}`,
              `${escapeHtml(contact.siteUrl)}`,
            ].join('\n');

        await sendMessage(token, chatId, confirmText, {
          replyMarkup: {
            inline_keyboard: [
              [{ text: isAm ? 'ቀጥታ አግኙን' : 'Message Team', url: `https://t.me/${contact.username}` }],
              [
                { text: isAm ? 'ድረ-ገጽ' : 'Website', url: contact.siteUrl },
                { text: isAm ? 'ፓኬጆች' : 'Packages', callback_data: `pub:lang:${pending.lang}` },
              ],
            ],
          },
        });
        return NextResponse.json({ ok: true });
      }
    }

    // Default welcome
    const view = buildWelcomeView();
    await sendMessage(token, chatId, view.text, { replyMarkup: view.replyMarkup });
  } catch (err) {
    console.error('Public bot webhook error:', err);
  }

  return NextResponse.json({ ok: true });
}
