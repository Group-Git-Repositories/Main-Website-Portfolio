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
        { command: 'prices', description: 'View all 12 items & live package totals' },
        { command: 'edit', description: 'Update any item price in ETB' },
        { command: 'pkgs', description: 'Toggle items & QR stand qty per package' },
        { command: 'export', description: 'Download live Excel (.xlsx) pricing sheet' },
        { command: 'log', description: 'View recent price changes' },
      ],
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
  } else {
    results.publicWebhook = { skipped: 'TELEGRAM_PUBLIC_BOT_TOKEN not set' };
  }

  return NextResponse.json({ ok: true, baseUrl: cleanOrigin, results });
}
