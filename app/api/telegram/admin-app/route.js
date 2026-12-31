import { NextResponse } from 'next/server';
import {
  getCompanyData,
  saveCompanyData,
  getInquiriesData,
  updateInquiry,
  deleteInquiry,
} from '../../../../lib/data';
import {
  getPricingModel,
  getPackageTotalsMap,
  syncPricingPackagesWithModel,
  applyItemPriceUpdate,
  applyPackageItemToggle,
  applyPackageQrQtyUpdate,
  toggleShowPricesOnWebsite,
  saveQuotePreset,
  deleteQuotePreset,
} from '../../../../lib/pricing';
import { authorizeAdminMiniApp } from '../../../../lib/telegramAuth';
import { buildPricingWorkbookBuffer } from '../../../../lib/pricingExcel';
import { sendDocumentBuffer } from '../../../../lib/telegram';

export const dynamic = 'force-dynamic';

const ALLOWED_STATUSES = new Set(['New', 'Contacted', 'Closed']);

async function persistModel(companyData, nextModel) {
  const nextData = {
    ...companyData,
    pricingModel: nextModel,
    pricingPackages: syncPricingPackagesWithModel(companyData.pricingPackages || [], nextModel),
  };
  await saveCompanyData(nextData);
  return nextData;
}

export async function GET(request) {
  const auth = authorizeAdminMiniApp(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  }

  const [companyData, inquiries] = await Promise.all([
    getCompanyData(),
    getInquiriesData(),
  ]);
  const pricingModel = getPricingModel(companyData);

  return NextResponse.json({
    ok: true,
    actor: auth.actor,
    pricingModel,
    totals: getPackageTotalsMap(pricingModel),
    inquiries: Array.isArray(inquiries) ? inquiries : [],
  });
}

export async function POST(request) {
  const auth = authorizeAdminMiniApp(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON' }, { status: 400 });
  }

  const action = body?.action;
  const companyData = await getCompanyData();
  const pm = getPricingModel(companyData);

  try {
    if (action === 'update_item_price') {
      const res = applyItemPriceUpdate(pm, body.itemId, body.newPrice, auth.actor);
      if (!res) return NextResponse.json({ ok: false, error: 'Invalid item or price' }, { status: 400 });
      await persistModel(companyData, res.model);
      return NextResponse.json({ ok: true, pricingModel: res.model, totals: res.afterTotals });
    }

    if (action === 'toggle_pkg_item') {
      const res = applyPackageItemToggle(pm, body.pkgId, body.itemId, auth.actor);
      if (!res) return NextResponse.json({ ok: false, error: 'Invalid package or item' }, { status: 400 });
      await persistModel(companyData, res.model);
      return NextResponse.json({ ok: true, pricingModel: res.model, totals: getPackageTotalsMap(res.model) });
    }

    if (action === 'update_qr_qty') {
      const res = applyPackageQrQtyUpdate(pm, body.pkgId, body.newQty, auth.actor);
      if (!res) return NextResponse.json({ ok: false, error: 'Invalid quantity' }, { status: 400 });
      await persistModel(companyData, res.model);
      return NextResponse.json({ ok: true, pricingModel: res.model, totals: getPackageTotalsMap(res.model) });
    }

    if (action === 'toggle_visibility') {
      const res = toggleShowPricesOnWebsite(pm, auth.actor);
      await persistModel(companyData, res.model);
      return NextResponse.json({ ok: true, pricingModel: res.model, totals: getPackageTotalsMap(res.model) });
    }

    if (action === 'save_preset') {
      const res = saveQuotePreset(
        pm,
        { name: body.name, itemIds: body.itemIds, qrStandQty: body.qrStandQty },
        auth.actor
      );
      await persistModel(companyData, res.model);
      return NextResponse.json({ ok: true, pricingModel: res.model, preset: res.preset });
    }

    if (action === 'delete_preset') {
      const res = deleteQuotePreset(pm, body.presetId);
      await persistModel(companyData, res.model);
      return NextResponse.json({ ok: true, pricingModel: res.model });
    }

    if (action === 'update_inquiry_status') {
      if (!body.id || !ALLOWED_STATUSES.has(body.status)) {
        return NextResponse.json({ ok: false, error: 'Invalid status' }, { status: 400 });
      }
      const updated = await updateInquiry(body.id, { status: body.status });
      if (!updated) return NextResponse.json({ ok: false, error: 'Inquiry not found' }, { status: 404 });
      return NextResponse.json({ ok: true, inquiry: updated });
    }

    if (action === 'delete_inquiry') {
      if (!body.id) return NextResponse.json({ ok: false, error: 'Missing id' }, { status: 400 });
      const deleted = await deleteInquiry(body.id);
      if (!deleted) return NextResponse.json({ ok: false, error: 'Inquiry not found' }, { status: 404 });
      return NextResponse.json({ ok: true });
    }

    if (action === 'export_telegram') {
      const token = process.env.TELEGRAM_ADMIN_BOT_TOKEN || '';
      const targetChatId = auth.actor?.id || (process.env.TELEGRAM_ADMIN_IDS || '').split(',')[0]?.trim();
      if (!token || !targetChatId) {
        return NextResponse.json({ ok: false, error: 'Cannot send to Telegram from this session.' }, { status: 400 });
      }
      const buffer = await buildPricingWorkbookBuffer(pm);
      const dateTag = new Date().toISOString().slice(0, 10);
      await sendDocumentBuffer(
        token,
        targetChatId,
        buffer,
        `ROHA_Dev_Pricing_${dateTag}.xlsx`,
        `<b>Live Pricing Export</b> (${dateTag})\nGenerated from Admin Mini App.`
      );
      return NextResponse.json({ ok: true, sent: true });
    }

    return NextResponse.json({ ok: false, error: 'Unknown action' }, { status: 400 });
  } catch (err) {
    console.error('Admin Mini App API error:', err);
    return NextResponse.json({ ok: false, error: err.message || 'Server error' }, { status: 500 });
  }
}
