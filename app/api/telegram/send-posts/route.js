import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '../../../../lib/auth';
import { sendPhotoUrl, getAdminIds } from '../../../../lib/telegram';

export const dynamic = 'force-dynamic';

const POSTS = [
  {
    id: 'welcome',
    image: '/channel_posts/00_welcome_banner.png',
    caption: [
      '<b>Welcome to ROHA Dev</b>',
      '',
      'We design and build fast, modern websites, QR digital menus, table reservation systems, and online ordering tailored specifically for Ethiopian cafés, restaurants, lounges, and hotels.',
      '',
      'Here you’ll get quick daily tips on how the right digital tools save printing costs, speed up service, and bring more guests to your tables.',
      '',
      'Explore our packages & live demos: @packagericebot',
      'Direct inquiries: @ROHAD_59  ·  +251 980717219',
    ].join('\n'),
  },
  {
    id: 'day1',
    image: '/channel_posts/01_qr_menu.jpg',
    caption: [
      '<b>Stop Reprinting Paper Menus Every Time Prices Change</b>',
      '',
      'With a QR digital menu, guests simply scan the table stand with their phone camera and see your full menu in under a second — clean photos, fasting & non-fasting categories, and always up-to-date prices.',
      '',
      'Faster service. Zero reprinting costs. Modern first impression.',
      '',
      'See packages: @packagericebot  ·  Order: @ROHAD_59',
    ].join('\n'),
  },
  {
    id: 'day2',
    image: '/channel_posts/02_phone_updates.jpg',
    caption: [
      '<b>Update Any Price or Mark Dishes Sold Out in Seconds</b>',
      '',
      'Ingredient costs move fast. Instead of waiting on designers or printers, our simple phone admin lets you change prices, swap photos, or hide sold-out items right from your phone — and guests see the update instantly.',
      '',
      'Run your menu at the speed of your kitchen.',
      '',
      'See packages: @packagericebot  ·  Order: @ROHAD_59',
    ].join('\n'),
  },
  {
    id: 'day3',
    image: '/channel_posts/03_table_booking.jpg',
    caption: [
      '<b>Fill More Tables Without Endless Phone Calls</b>',
      '',
      'Guests want to reserve a table or VIP spot quickly — even after closing hours. An online table booking form lets customers request their date, time, and party size in seconds while your staff gets instant Telegram alerts.',
      '',
      'Better planning for your team. Smoother experience for your guests.',
      '',
      'See packages: @packagericebot  ·  Order: @ROHAD_59',
    ].join('\n'),
  },
];

// Protected endpoint to deliver draft channel posts to your private @unitPriceBot DM so you can review & forward to Saved Messages / Channel.
// Usage: GET /api/telegram/send-posts?secret=<TELEGRAM_WEBHOOK_SECRET>&chatId=<YOUR_USER_ID>&post=all
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const querySecret = searchParams.get('secret') || '';
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  const session = getSessionFromRequest(request);

  if (!session && (!expectedSecret || querySecret !== expectedSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const token = process.env.TELEGRAM_CONTENT_BOT_TOKEN || process.env.TELEGRAM_ADMIN_BOT_TOKEN || '';
  if (!token) {
    return NextResponse.json({ error: 'TELEGRAM_CONTENT_BOT_TOKEN (or TELEGRAM_ADMIN_BOT_TOKEN) not set' }, { status: 503 });
  }

  const requestedChatId = searchParams.get('chatId') || process.env.TELEGRAM_CONTENT_CHAT_ID || getAdminIds()[0];
  if (!requestedChatId) {
    return NextResponse.json({ error: 'Missing chatId' }, { status: 400 });
  }

  const which = (searchParams.get('post') || 'all').toLowerCase();
  const toSend = which === 'all' ? POSTS : POSTS.filter((p) => p.id === which);
  if (toSend.length === 0) {
    return NextResponse.json({ error: 'Unknown post id. Use welcome, day1, day2, day3, or all.' }, { status: 400 });
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, '');
  const results = [];

  for (const post of toSend) {
    const res = await sendPhotoUrl(
      token,
      requestedChatId,
      `${siteUrl}${post.image}`,
      post.caption,
      {
        replyMarkup: {
          inline_keyboard: [
            [
              { text: 'View Packages', url: 'https://t.me/packagericebot' },
              { text: 'Contact Us', url: 'https://t.me/ROHAD_59' },
            ],
          ],
        },
      }
    );
    results.push({ id: post.id, ok: Boolean(res?.ok), description: res?.description || null });
  }

  return NextResponse.json({ ok: true, chatId: requestedChatId, sent: results });
}
