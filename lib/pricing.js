// Single source of truth for ROHA Dev's 12-item modular pricing model.
// Default values match Resources/ROHA_Dev_Modular_Pricing_Model.xlsx.

export const DEFAULT_PRICING_MODEL = {
  currency: 'ETB',
  showPricesOnWebsite: true,
  items: [
    {
      id: 'domain',
      num: 1,
      nameEn: 'Domain (+ 1st-yr hosting setup)',
      nameAm: 'ዶሜይን (+ የ1 ዓመት ሆስቲንግ)',
      group: 'infrastructure',
      unitPrice: 2000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'one_lang',
      num: 2,
      nameEn: 'One language option (EN or AM)',
      nameAm: 'አንድ ቋንቋ (አማርኛ ወይም እንግሊዝኛ)',
      group: 'language',
      unitPrice: 0,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'bilingual',
      num: 3,
      nameEn: 'Bilingual option (AM + EN)',
      nameAm: 'ሁለት ቋንቋ (አማርኛ እና እንግሊዝኛ)',
      group: 'language',
      unitPrice: 10000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'static_site',
      num: 4,
      nameEn: 'Simple static website (no admin)',
      nameAm: 'ቀላል ስታቲክ ድረ-ገጽ (አድሚን የሌለው)',
      group: 'core',
      unitPrice: 12000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'dynamic_site',
      num: 5,
      nameEn: 'Dynamic website (+ phone admin CMS)',
      nameAm: 'ዳይናሚክ ድረ-ገጽ (+ የስልክ አድሚን ገጽ)',
      group: 'core',
      unitPrice: 22000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'menu_only',
      num: 6,
      nameEn: 'Only menu website (QR menu-only)',
      nameAm: 'ሜኑ ብቻ ድረ-ገጽ (QR ሜኑ)',
      group: 'core',
      unitPrice: 14000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'ordering',
      num: 7,
      nameEn: 'Ordering website (cart & checkout)',
      nameAm: 'የማዘዣ ድረ-ገጽ (ካርት እና ቼክአውት)',
      group: 'addon',
      unitPrice: 12000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'booking',
      num: 8,
      nameEn: 'Booking website (table & VIP form)',
      nameAm: 'የጠረጴዛ ማስያዣ (Booking & VIP)',
      group: 'addon',
      unitPrice: 8000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'telegram',
      num: 9,
      nameEn: 'Telegram integration (instant alerts)',
      nameAm: 'ቴሌግራም ማሳወቂያ (Instant Alerts)',
      group: 'addon',
      unitPrice: 5000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'payment',
      num: 10,
      nameEn: 'Payment integration (Chapa)',
      nameAm: 'ኦንላይን ክፍያ (Chapa)',
      group: 'addon',
      unitPrice: 15000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'showcase',
      num: 11,
      nameEn: 'Showcase room (gallery & specials)',
      nameAm: 'የፎቶ ማሳያ ክፍል (Gallery & Specials)',
      group: 'addon',
      unitPrice: 7000,
      isPerUnit: false,
      unitLabel: '',
    },
    {
      id: 'qr_stand',
      num: 12,
      nameEn: 'QR code stand (acrylic holder)',
      nameAm: 'የQR ኮድ መያዣ ስታንድ (Acrylic)',
      group: 'hardware',
      unitPrice: 600,
      isPerUnit: true,
      unitLabel: 'pc',
    },
  ],
  packages: [
    {
      id: 'pkg-qr-menu',
      shortCode: 'qr',
      nameEn: 'QR Digital Menu',
      nameAm: 'QR ዲጂታል ሜኑ',
      turnaroundEn: '7 Days',
      turnaroundAm: '7 ቀናት',
      idealForEn: 'Cafés, bakeries, juice bars, and quick-service food spots',
      idealForAm: 'ለካፌዎች፣ ኬክ ቤቶች እና ፈጣን ምግብ ቤቶች',
      itemIds: ['domain', 'one_lang', 'menu_only', 'qr_stand'],
      qrStandQty: 5,
    },
    {
      id: 'pkg-standard-restaurant',
      shortCode: 'std',
      nameEn: 'Standard Restaurant & Bar',
      nameAm: 'ስታንዳርድ ሬስቶራንት እና ባር',
      turnaroundEn: '14 Days',
      turnaroundAm: '14 ቀናት',
      idealForEn: 'Traditional Ethiopian restaurants, lounges, and family dining',
      idealForAm: 'ለባህላዊ ምግብ ቤቶች፣ ላውንጆች እና ቤተሰባዊ ሬስቶራንቶች',
      itemIds: ['domain', 'one_lang', 'dynamic_site', 'booking', 'telegram', 'showcase', 'qr_stand'],
      qrStandQty: 10,
    },
    {
      id: 'pkg-premium-dining',
      shortCode: 'prm',
      nameEn: 'Premium Dining & Multi-Branch',
      nameAm: 'ፕሪሚየም ዳይኒንግ እና መልቲ-ብራንች',
      turnaroundEn: '14–21 Days',
      turnaroundAm: '14–21 ቀናት',
      idealForEn: 'Multi-branch restaurant chains, luxury hotel dining, and high-volume lounges',
      idealForAm: 'ለብዙ ቅርንጫፍ ሬስቶራንቶች እና ሆቴሎች',
      itemIds: ['domain', 'bilingual', 'dynamic_site', 'ordering', 'booking', 'telegram', 'payment', 'showcase', 'qr_stand'],
      qrStandQty: 15,
    },
  ],
  history: [],
};

export function cloneDefaultPricingModel() {
  return JSON.parse(JSON.stringify(DEFAULT_PRICING_MODEL));
}

export function getPricingModel(companyData) {
  const pm = companyData?.pricingModel;
  if (!pm || !Array.isArray(pm.items) || !Array.isArray(pm.packages) || pm.items.length === 0) {
    return cloneDefaultPricingModel();
  }
  return {
    currency: pm.currency || 'ETB',
    showPricesOnWebsite: pm.showPricesOnWebsite !== false,
    items: pm.items,
    packages: pm.packages,
    history: Array.isArray(pm.history) ? pm.history : [],
    presets: Array.isArray(pm.presets) ? pm.presets : [],
  };
}

export function formatEtb(amount) {
  const n = Number(amount) || 0;
  return `${n.toLocaleString('en-US')} ETB`;
}

export function getItemById(pricingModel, itemId) {
  return pricingModel.items.find((it) => it.id === itemId) || null;
}

export function calculateSelectionTotal(pricingModel, selectedItemIds = [], qrStandQty = 0) {
  const idSet = new Set(selectedItemIds);
  let total = 0;
  for (const item of pricingModel.items) {
    if (!idSet.has(item.id)) continue;
    if (item.isPerUnit) {
      total += (Number(item.unitPrice) || 0) * Math.max(0, Number(qrStandQty) || 0);
    } else {
      total += Number(item.unitPrice) || 0;
    }
  }
  return total;
}

export function calculatePackageTotal(pricingModel, pkg) {
  if (!pkg) return 0;
  return calculateSelectionTotal(pricingModel, pkg.itemIds || [], pkg.qrStandQty || 0);
}

export function getPackageTotalsMap(pricingModel) {
  const map = {};
  for (const pkg of pricingModel.packages) {
    map[pkg.id] = calculatePackageTotal(pricingModel, pkg);
  }
  return map;
}

export function syncPricingPackagesWithModel(pricingPackages = [], pricingModel) {
  const showPrices = pricingModel.showPricesOnWebsite !== false;
  return pricingPackages.map((pkg) => {
    const modelPkg = pricingModel.packages.find((p) => p.id === pkg.id);
    if (!modelPkg) return pkg;
    const total = calculatePackageTotal(pricingModel, modelPkg);
    return {
      ...pkg,
      price: showPrices ? formatEtb(total) : '',
      calculatedPrice: total,
      turnaround: pkg.turnaround || modelPkg.turnaroundEn,
    };
  });
}

export function applyItemPriceUpdate(pricingModel, itemId, newPrice, actor = {}) {
  const next = JSON.parse(JSON.stringify(pricingModel));
  const item = next.items.find((it) => it.id === itemId);
  if (!item) return null;

  const oldPrice = Number(item.unitPrice) || 0;
  const parsedNew = Math.max(0, Math.round(Number(newPrice)));
  if (!Number.isFinite(parsedNew)) return null;

  const beforeTotals = getPackageTotalsMap(next);
  item.unitPrice = parsedNew;
  const afterTotals = getPackageTotalsMap(next);

  const entry = {
    at: new Date().toISOString(),
    actorId: actor.id || null,
    actorName: actor.name || 'Admin',
    action: 'item_price',
    targetId: item.id,
    targetLabel: `#${item.num} ${item.nameEn}`,
    oldValue: oldPrice,
    newValue: parsedNew,
  };
  next.history = [entry, ...(next.history || [])].slice(0, 30);

  return { model: next, item, oldPrice, newPrice: parsedNew, beforeTotals, afterTotals, entry };
}

export function applyPackageItemToggle(pricingModel, packageId, itemId, actor = {}) {
  const next = JSON.parse(JSON.stringify(pricingModel));
  const pkg = next.packages.find((p) => p.id === packageId);
  const item = next.items.find((it) => it.id === itemId);
  if (!pkg || !item) return null;

  const beforeTotal = calculatePackageTotal(next, pkg);
  const idx = pkg.itemIds.indexOf(itemId);
  let enabled = false;

  if (idx >= 0) {
    pkg.itemIds.splice(idx, 1);
    enabled = false;
  } else {
    // Enforce mutual exclusivity for language and website core groups
    if (item.group === 'language' || item.group === 'core') {
      const sameGroupIds = new Set(next.items.filter((i) => i.group === item.group).map((i) => i.id));
      pkg.itemIds = pkg.itemIds.filter((id) => !sameGroupIds.has(id));
    }
    pkg.itemIds.push(itemId);
    enabled = true;
  }

  const afterTotal = calculatePackageTotal(next, pkg);
  const entry = {
    at: new Date().toISOString(),
    actorId: actor.id || null,
    actorName: actor.name || 'Admin',
    action: 'package_toggle',
    targetId: `${pkg.id}:${item.id}`,
    targetLabel: `${pkg.nameEn} — #${item.num} ${item.nameEn}`,
    oldValue: enabled ? 'OFF' : 'ON',
    newValue: enabled ? 'ON' : 'OFF',
  };
  next.history = [entry, ...(next.history || [])].slice(0, 30);

  return { model: next, pkg, item, enabled, beforeTotal, afterTotal };
}

export function applyPackageQrQtyUpdate(pricingModel, packageId, newQty, actor = {}) {
  const next = JSON.parse(JSON.stringify(pricingModel));
  const pkg = next.packages.find((p) => p.id === packageId);
  if (!pkg) return null;

  const oldQty = Number(pkg.qrStandQty) || 0;
  const parsedQty = Math.max(0, Math.round(Number(newQty)));
  if (!Number.isFinite(parsedQty)) return null;

  const beforeTotal = calculatePackageTotal(next, pkg);
  pkg.qrStandQty = parsedQty;
  if (parsedQty > 0 && !pkg.itemIds.includes('qr_stand')) {
    pkg.itemIds.push('qr_stand');
  }
  const afterTotal = calculatePackageTotal(next, pkg);

  const entry = {
    at: new Date().toISOString(),
    actorId: actor.id || null,
    actorName: actor.name || 'Admin',
    action: 'qr_qty',
    targetId: pkg.id,
    targetLabel: `${pkg.nameEn} — QR stand qty`,
    oldValue: oldQty,
    newValue: parsedQty,
  };
  next.history = [entry, ...(next.history || [])].slice(0, 30);

  return { model: next, pkg, oldQty, newQty: parsedQty, beforeTotal, afterTotal };
}

export function toggleShowPricesOnWebsite(pricingModel, actor = {}) {
  const next = JSON.parse(JSON.stringify(pricingModel));
  const oldVal = next.showPricesOnWebsite !== false;
  next.showPricesOnWebsite = !oldVal;

  const entry = {
    at: new Date().toISOString(),
    actorId: actor.id || null,
    actorName: actor.name || 'Admin',
    action: 'visibility',
    targetId: 'showPricesOnWebsite',
    targetLabel: 'Website package prices visibility',
    oldValue: oldVal ? 'SHOWN' : 'HIDDEN',
    newValue: next.showPricesOnWebsite ? 'SHOWN' : 'HIDDEN',
  };
  next.history = [entry, ...(next.history || [])].slice(0, 30);
  return { model: next, showPricesOnWebsite: next.showPricesOnWebsite };
}

export function saveQuotePreset(pricingModel, { name, itemIds, qrStandQty }, actor = {}) {
  const next = JSON.parse(JSON.stringify(pricingModel));
  const cleanName = String(name || 'Custom Quote').trim().slice(0, 40);
  const preset = {
    id: `pre_${Date.now().toString(36)}`,
    name: cleanName,
    itemIds: Array.isArray(itemIds) ? [...itemIds] : [],
    qrStandQty: Math.max(0, Math.round(Number(qrStandQty) || 0)),
    createdBy: actor.name || 'Admin',
    createdAt: new Date().toISOString(),
  };
  next.presets = [preset, ...(next.presets || [])].slice(0, 15);
  return { model: next, preset };
}

export function deleteQuotePreset(pricingModel, presetId) {
  const next = JSON.parse(JSON.stringify(pricingModel));
  const before = (next.presets || []).length;
  next.presets = (next.presets || []).filter((p) => p.id !== presetId);
  return { model: next, removed: next.presets.length < before };
}
