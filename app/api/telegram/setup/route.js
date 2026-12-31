import { NextResponse } from 'next/server';
import { getSessionFromRequest } from '../../../../lib/auth';
import { callTelegram } from '../../../../lib/telegram';

export const dynamic = 'force-dynamic';

// One-click webhook registration route (protected by admin session OR ?secret=TELEGRAM_WEBHOOK_SECRET).
// Usage after deploying tokens: GET /api/telegram/setup?secret=<your_secret>
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const querySecret = searchParams.get('secret') || '';
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  const session = getSessionFromRequest(request);

  if (!session && (!expectedSecret || querySecret !== expectedSecret)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const origin =
    searchParams.get('baseUrl') ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    new URL(request.url).origin;
  const cleanOrigin = origin.replace(/\/$/, '');

  const results = {};

  const adminToken = process.env.TELEGRAM_ADMIN_BOT_TOKEN;
  if (adminToken) {
    const adminSecret =
      process.env.TELEGRAM_ADMIN_WEBHOOK_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET || '';
    results.adminWebhook = await callTelegram(adminToken, 'setWebhook', {
      url: `${cleanOrigin}/api/telegram/admin`,
      ...(adminSecret ? { secret_token: adminSecret } : {}),
    });
    results.adminCommands = await callTelegram(adminToken, 'setMyCommands', {
      commands: [
        { command: 'viewpkgs', description: 'View all 3 packages & included items' },
        { command: 'calc', description: 'Interactive 12-item quote calculator' },
        { command: 'prices', description: 'View all 12 unit prices' },
        { command: 'edit', description: 'Update any item price in ETB' },
        { command: 'pkgs', description: 'Edit items & QR qty per package' },
        { command: 'presets', description: 'Load or delete saved quote presets' },
        { command: 'export', description: 'Download live Excel (.xlsx) pricing sheet' },
        { command: 'log', description: 'View recent price changes' },
        { command: 'chatid', description: 'Get Telegram group ID for order alerts' },
      ],
    });
    results.adminMenuButton = await callTelegram(adminToken, 'setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'Admin App',
        web_app: { url: `${cleanOrigin}/tg-admin` },
      },
    });
  } else {
    results.adminWebhook = { skipped: 'TELEGRAM_ADMIN_BOT_TOKEN not set' };
  }

  const publicToken = process.env.TELEGRAM_PUBLIC_BOT_TOKEN;
  if (publicToken) {
    const publicSecret =
      process.env.TELEGRAM_PUBLIC_WEBHOOK_SECRET || process.env.TELEGRAM_WEBHOOK_SECRET || '';
    results.publicWebhook = await callTelegram(publicToken, 'setWebhook', {
      url: `${cleanOrigin}/api/telegram/public`,
      ...(publicSecret ? { secret_token: publicSecret } : {}),
    });
    results.publicCommands = await callTelegram(publicToken, 'setMyCommands', {
      commands: [
        { command: 'start', description: 'View packages & prices (EN / አማርኛ)' },
      ],
    });
    results.publicMenuButton = await callTelegram(publicToken, 'setChatMenuButton', {
      menu_button: {
        type: 'web_app',
        text: 'Packages',
        web_app: { url: `${cleanOrigin}/tg-app` },
      },
    });
  } else {
    results.publicWebhook = { skipped: 'TELEGRAM_PUBLIC_BOT_TOKEN not set' };
  }

  return NextResponse.json({ ok: true, baseUrl: cleanOrigin, results });
}
