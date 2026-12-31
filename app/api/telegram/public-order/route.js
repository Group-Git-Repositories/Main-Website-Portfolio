import { NextResponse } from 'next/server';
import { getCompanyData, saveInquiry } from '../../../../lib/data';
import {
  getPricingModel,
  formatEtb,
  calculatePackageTotal,
} from '../../../../lib/pricing';
import {
  getOrderAlertTargets,
  sendMessage,
  escapeHtml,
} from '../../../../lib/telegram';

export const dynamic = 'force-dynamic';

const DIVIDER = '────────────────────';

function generateOrderRef() {
  return `RD-${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const shortCode = String(body?.shortCode || '').trim();
    const restaurantName = String(body?.restaurantName || '').trim().slice(0, 100);
    const phone = String(body?.phone || '').trim().slice(0, 40);
    const lang = body?.lang === 'am' ? 'am' : 'en';
    const tgUser = body?.telegramUser || {};

    if (!shortCode || restaurantName.length < 2) {
      return NextResponse.json(
        { ok: false, error: lang === 'am' ? 'እባክዎ የሬስቶራንት ስም ይጻፉ።' : 'Please enter your restaurant or café name.' },
        { status: 400 }
      );
    }

    if (phone.replace(/\D/g, '').length < 9) {
      return NextResponse.json(
        { ok: false, error: lang === 'am' ? 'እባክዎ ትክክለኛ ስልክ ቁጥር ይጻፉ።' : 'Please enter a valid phone number.' },
        { status: 400 }
      );
    }

    const companyData = await getCompanyData();
    const pm = getPricingModel(companyData);
    const pkg = pm.packages.find((p) => p.shortCode === shortCode);
    if (!pkg) {
      return NextResponse.json({ ok: false, error: 'Package not found.' }, { status: 404 });
    }

    // Recompute authoritative price on server
    const total = calculatePackageTotal(pm, pkg);
    const selectedItems = pm.items
      .filter((i) => pkg.itemIds.includes(i.id))
      .map((i) => (i.isPerUnit ? `${i.nameEn} (${pkg.qrStandQty} pcs)` : i.nameEn));

    const clientName = [tgUser.first_name, tgUser.last_name].filter(Boolean).join(' ') || 'Mini App Client';
    const telegramHandle = tgUser.username
      ? `@${tgUser.username}`
      : tgUser.id
        ? `ID: ${tgUser.id}`
        : 'Web Mini App';

    const orderRef = generateOrderRef();
    const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://main-website-portfolio-sandy.vercel.app').replace(/\/$/, '');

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
      message: `Ordered ${pkg.nameEn} via Telegram Mini App.`,
    });

    // Notify Telegram Order Group (or admin IDs fallback)
    const adminToken = process.env.TELEGRAM_ADMIN_BOT_TOKEN || '';
    const targets = getOrderAlertTargets();
    if (adminToken && targets.length > 0) {
      const alertMsg = [
        `<b>NEW ORDER  ·  ${escapeHtml(orderRef)}</b>`,
        '<i>Via Public Telegram Mini App</i>',
        DIVIDER,
        `<blockquote><b>Restaurant:</b> ${escapeHtml(restaurantName)}\n<b>Phone:</b> <code>${escapeHtml(phone)}</code>\n<b>Telegram:</b> ${escapeHtml(clientName)} (${escapeHtml(telegramHandle)})</blockquote>`,
        `<blockquote><b>Package:</b> ${escapeHtml(pkg.nameEn)}\n<b>Price:</b> <code>${formatEtb(total)}</code>\n<b>Delivery:</b> ${escapeHtml(pkg.turnaroundEn)}</blockquote>`,
        `<blockquote expandable><b>Included Items (${selectedItems.length})</b>\n${selectedItems.map((it) => `• ${escapeHtml(it)}`).join('\n')}</blockquote>`,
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
          await sendMessage(adminToken, targetId, alertMsg, { replyMarkup });
        } catch (err) {
          console.error(`Failed to send Mini App alert to ${targetId}:`, err);
        }
      }
    }

    return NextResponse.json({
      ok: true,
      orderRef,
      packageName: lang === 'am' ? pkg.nameAm : pkg.nameEn,
      turnaround: lang === 'am' ? pkg.turnaroundAm : pkg.turnaroundEn,
      totalFormatted: formatEtb(total),
      restaurantName,
      phone,
    });
  } catch (err) {
    console.error('Mini App order error:', err);
    return NextResponse.json({ ok: false, error: 'Could not submit order. Please try again.' }, { status: 500 });
  }
}
