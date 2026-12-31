import crypto from 'crypto';
import { isAuthorizedAdmin } from './telegram';
import { getSessionFromRequest } from './auth';

// Verifies Telegram WebApp initData HMAC-SHA256 signature per official Telegram docs.
export function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');

    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    const secretKey = crypto
      .createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    const computedHash = crypto
      .createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    const bufA = Buffer.from(hash, 'hex');
    const bufB = Buffer.from(computedHash, 'hex');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return null;
    }

    const authDate = parseInt(params.get('auth_date') || '0', 10);
    // Reject initData older than 24 hours
    if (authDate && Date.now() / 1000 - authDate > 86400) {
      return null;
    }

    const userRaw = params.get('user');
    const user = userRaw ? JSON.parse(userRaw) : null;
    return { user, authDate };
  } catch {
    return null;
  }
}

export function authorizeAdminMiniApp(request) {
  const initData = request.headers.get('x-telegram-init-data') || '';
  const botToken = process.env.TELEGRAM_ADMIN_BOT_TOKEN || '';

  if (initData && botToken) {
    const verified = verifyTelegramInitData(initData, botToken);
    if (!verified?.user?.id) {
      return { ok: false, error: 'Invalid Telegram signature' };
    }
    if (!isAuthorizedAdmin(verified.user.id)) {
      return { ok: false, error: 'Access denied: ID not in TELEGRAM_ADMIN_IDS', userId: verified.user.id };
    }
    const u = verified.user;
    return {
      ok: true,
      actor: {
        id: u.id,
        name: u.username ? `@${u.username}` : [u.first_name, u.last_name].filter(Boolean).join(' ') || `ID ${u.id}`,
      },
    };
  }

  // Fallback for logged-in web admin session
  const session = getSessionFromRequest(request);
  if (session) {
    return { ok: true, actor: { id: null, name: 'Web Admin' } };
  }

  return { ok: false, error: 'Unauthorized: Open this app inside @unitPriceBot.' };
}
