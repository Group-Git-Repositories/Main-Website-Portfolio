'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Store,
  X,
  Zap,
  CreditCard,
} from 'lucide-react';
import {
  DEFAULT_PRICING_MODEL,
  calculatePackageTotal,
  formatEtb,
} from '../../lib/pricing';
import SmartImage from '../../components/ui/SmartImage';

const PACKAGE_META = {
  qr: {
    image: '/projects/rs_desktop.png',
    demoUrl: 'https://r-s-nine.vercel.app',
    demoLabelEn: 'Live Demo: R&S',
    demoLabelAm: 'ምሳሌ: R&S',
    badgeEn: 'Fast Launch',
    badgeAm: 'ፈጣን ጅምር',
  },
  std: {
    image: '/projects/sheba_desktop.png',
    demoUrl: 'https://sheba-pi.vercel.app/',
    demoLabelEn: 'Live Demo: SHEBA',
    demoLabelAm: 'ምሳሌ: SHEBA',
    badgeEn: 'Most Popular',
    badgeAm: 'በብዛት የተመረጠ',
    popular: true,
  },
  prm: {
    image: '/projects/lafto_desktop.png',
    demoUrl: 'https://lafto-lounge-restaurant.vercel.app/',
    demoLabelEn: 'Live Demo: Lafto',
    demoLabelAm: 'ምሳሌ: Lafto',
    badgeEn: 'Full System',
    badgeAm: 'ሙሉ ሲስተም',
  },
};

function haptic(type = 'light') {
  try {
    const h = window?.Telegram?.WebApp?.HapticFeedback;
    if (!h) return;
    if (type === 'success' || type === 'error' || type === 'warning') {
      h.notificationOccurred(type);
    } else if (type === 'selection') {
      h.selectionChanged();
    } else {
      h.impactOccurred(type);
    }
  } catch {}
}

export default function PublicTelegramMiniApp() {
  const [lang, setLang] = useState('en');
  const [isDark, setIsDark] = useState(false);
  const [pricingModel, setPricingModel] = useState(DEFAULT_PRICING_MODEL);
  const [contact, setContact] = useState({ username: 'ROHAD_59', phone: '+251 980717219' });
  const [expandedCode, setExpandedCode] = useState(null);
  const [selectedCode, setSelectedCode] = useState('std');
  const [orderSheetOpen, setOrderSheetOpen] = useState(false);
  const [restaurantName, setRestaurantName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [tgUser, setTgUser] = useState(null);
  const [imgRetryKey, setImgRetryKey] = useState(0);

  const isAm = lang === 'am';

  // Refresh images when Telegram Mini App resumes from background (prevents WebView eviction)
  useEffect(() => {
    const refreshImages = () => setImgRetryKey((k) => k + 1);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshImages();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const tg = window?.Telegram?.WebApp;
    tg?.onEvent?.('activated', refreshImages);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      tg?.offEvent?.('activated', refreshImages);
    };
  }, []);

  // Init Telegram WebApp theme + user + live content
  useEffect(() => {
    const tg = window?.Telegram?.WebApp;
    if (tg) {
      try {
        tg.ready();
        tg.expand();
        setIsDark(tg.colorScheme === 'dark');
        if (tg.initDataUnsafe?.user) {
          setTgUser(tg.initDataUnsafe.user);
        }
        const onTheme = () => setIsDark(tg.colorScheme === 'dark');
        tg.onEvent?.('themeChanged', onTheme);
      } catch {}
    } else if (typeof window !== 'undefined' && window.matchMedia) {
      setIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
    }

    fetch('/api/content', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.pricingModel?.items?.length) {
          setPricingModel(data.pricingModel);
        }
        if (data?.company) {
          setContact({
            username: data.company?.channels?.telegram?.username || 'ROHAD_59',
            phone: data.company?.phone || '+251 980717219',
          });
        }
      })
      .catch(() => {});
  }, []);

  const packages = pricingModel.packages || [];
  const selectedPkg = useMemo(
    () => packages.find((p) => p.shortCode === selectedCode) || packages[0],
    [packages, selectedCode]
  );

  // Sync Telegram native MainButton when browsing packages
  useEffect(() => {
    const tg = window?.Telegram?.WebApp;
    if (!tg?.MainButton || !selectedPkg) return;

    if (orderSheetOpen || confirmation) {
      tg.MainButton.hide();
      return;
    }

    const total = calculatePackageTotal(pricingModel, selectedPkg);
    const label = isAm
      ? `እዘዝ: ${selectedPkg.nameAm} — ${formatEtb(total)}`
      : `Order ${selectedPkg.nameEn.replace(' & Multi-Branch', '')} — ${formatEtb(total)}`;

    tg.MainButton.setText(label);
    tg.MainButton.setParams?.({
      color: '#0891B2',
      text_color: '#FFFFFF',
    });
    tg.MainButton.show();

    const handleClick = () => {
      haptic('medium');
      setErrorMsg('');
      setOrderSheetOpen(true);
    };
    tg.MainButton.onClick(handleClick);

    return () => {
      try {
        tg.MainButton.offClick(handleClick);
      } catch {}
    };
  }, [selectedPkg, pricingModel, isAm, orderSheetOpen, confirmation]);

  function openExternal(url) {
    haptic('light');
    const tg = window?.Telegram?.WebApp;
    if (tg?.openLink && /^https?:/.test(url)) {
      if (url.includes('t.me/') && tg.openTelegramLink) {
        tg.openTelegramLink(url);
      } else {
        tg.openLink(url);
      }
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  function handleShareContact() {
    haptic('light');
    const tg = window?.Telegram?.WebApp;
    if (!tg?.requestContact) return;
    tg.requestContact((shared, eventData) => {
      if (shared && eventData?.responseUnsafe?.contact?.phone_number) {
        const raw = eventData.responseUnsafe.contact.phone_number;
        setPhone(raw.startsWith('+') ? raw : `+${raw}`);
        haptic('success');
      }
    });
  }

  async function handleSubmitOrder(e) {
    e.preventDefault();
    if (!selectedPkg) return;
    setErrorMsg('');
    setSubmitting(true);
    haptic('medium');

    try {
      const res = await fetch('/api/telegram/public-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shortCode: selectedPkg.shortCode,
          restaurantName,
          phone,
          lang,
          telegramUser: tgUser,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || 'Could not submit order.');
        haptic('error');
        return;
      }
      setConfirmation(json);
      setOrderSheetOpen(false);
      setRestaurantName('');
      setPhone('');
      haptic('success');
    } catch {
      setErrorMsg(isAm ? 'ችግር ተፈጥሯል። እባክዎ እንደገና ይሞክሩ።' : 'Network error. Please try again.');
      haptic('error');
    } finally {
      setSubmitting(false);
    }
  }

  const theme = isDark
    ? {
        bg: 'bg-[#070B16] text-slate-100',
        card: 'bg-[#0E1626] border-slate-800',
        cardSelected: 'bg-[#0E1626] border-cyan-400 ring-1 ring-cyan-400/60',
        muted: 'text-slate-400',
        chip: 'bg-slate-900 border-slate-800 text-slate-300',
        input: 'bg-slate-950 border-slate-700 text-white placeholder-slate-500',
        sheet: 'bg-[#0E1626] border-slate-800',
        header: 'bg-[#070B16]/90 border-slate-800/80',
      }
    : {
        bg: 'bg-slate-50 text-slate-900',
        card: 'bg-white border-slate-200',
        cardSelected: 'bg-white border-cyan-600 ring-1 ring-cyan-600/40 shadow-md',
        muted: 'text-slate-600',
        chip: 'bg-white border-slate-200 text-slate-700',
        input: 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400',
        sheet: 'bg-white border-slate-200',
        header: 'bg-slate-50/90 border-slate-200/80',
      };

  // --- Confirmation Screen ---
  if (confirmation) {
    return (
      <div className={`min-h-screen px-4 py-8 flex flex-col justify-center ${theme.bg}`}>
        <div className={`max-w-md w-full mx-auto rounded-3xl border p-6 space-y-5 shadow-lg ${theme.card}`}>
          <div className="flex flex-col items-center text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h1 className="text-xl font-extrabold tracking-tight">
              {isAm ? 'እናመሰግናለን — ትዕዛዝዎ ተረጋግጧል' : 'Order Request Confirmed'}
            </h1>
            <p className={`text-sm ${theme.muted}`}>
              {isAm
                ? 'ቡድናችን በቅርብ ሰዓት ውስጥ ይደውልልዎታል።'
                : 'Our team will reach out shortly to confirm and start building.'}
            </p>
          </div>

          <div className={`rounded-2xl border p-4 space-y-2.5 text-sm ${theme.chip}`}>
            <div className="flex justify-between gap-2">
              <span className={theme.muted}>{isAm ? 'መለያ ቁጥር' : 'Order Ref'}</span>
              <span className="font-mono font-bold text-cyan-500">{confirmation.orderRef}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className={theme.muted}>{isAm ? 'ሬስቶራንት' : 'Restaurant'}</span>
              <span className="font-semibold text-right">{confirmation.restaurantName}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className={theme.muted}>{isAm ? 'ስልክ' : 'Phone'}</span>
              <span className="font-mono">{confirmation.phone}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className={theme.muted}>{isAm ? 'ፓኬጅ' : 'Package'}</span>
              <span className="font-semibold text-right">{confirmation.packageName}</span>
            </div>
            <div className="flex justify-between gap-2 pt-2 border-t border-slate-500/20">
              <span className={theme.muted}>{isAm ? 'ዋጋ' : 'Total Price'}</span>
              <span className="font-mono font-extrabold text-cyan-600 dark:text-cyan-400">
                {confirmation.totalFormatted}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => openExternal(`https://t.me/${contact.username}`)}
              className="py-3 px-3 rounded-xl bg-cyan-600 text-white font-bold text-sm flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              @{contact.username}
            </button>
            <button
              type="button"
              onClick={() => {
                haptic('light');
                setConfirmation(null);
              }}
              className={`py-3 px-3 rounded-xl border font-semibold text-sm ${theme.chip}`}
            >
              {isAm ? 'ፓኬጆች' : 'View Packages'}
            </button>
          </div>

          <p className={`text-center text-xs font-mono ${theme.muted}`}>
            {contact.phone}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen pb-24 ${theme.bg}`}>
      {/* Sticky Top Header */}
      <header className={`sticky top-0 z-20 backdrop-blur-md border-b px-4 py-3 ${theme.header}`}>
        <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-1 shrink-0">
              <img src="/logo.png" alt="ROHA Dev" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="font-extrabold text-sm leading-tight">ROHA Dev</div>
              <div className={`text-[11px] leading-tight ${theme.muted}`}>
                {isAm ? 'የሬስቶራንት ድረ-ገጽ ፓኬጆች' : 'Restaurant Packages'}
              </div>
            </div>
          </div>

          {/* EN / AM Switch */}
          <div className={`inline-flex p-0.5 rounded-xl border ${theme.chip}`}>
            {[
              { code: 'en', label: 'EN' },
              { code: 'am', label: 'አማ' },
            ].map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  haptic('selection');
                  setLang(item.code);
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  lang === item.code
                    ? 'bg-cyan-600 text-white'
                    : theme.muted
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-lg mx-auto px-4 pt-5 space-y-4">
        <div className="space-y-1">
          <h1 className="text-xl font-extrabold tracking-tight">
            {isAm ? 'ለሬስቶራንትዎ ተስማሚ ፓኬጅ ይምረጡ' : 'Choose Your Restaurant Package'}
          </h1>
          <p className={`text-xs ${theme.muted}`}>
            {isAm
              ? 'ሁሉም ፓኬጆች የ1 ዓመት ሆስቲንግ እና ቀላል የዋጋ ማስተካከያ ያካትታሉ።'
              : 'Every package includes 1-year hosting setup and fast mobile design.'}
          </p>
        </div>

        {/* Strictly 3 Vertical Package Cards */}
        <div className="space-y-4">
          {packages.map((pkg) => {
            const meta = PACKAGE_META[pkg.shortCode] || {};
            const total = calculatePackageTotal(pricingModel, pkg);
            const isSelected = selectedPkg?.shortCode === pkg.shortCode;
            const isExpanded = expandedCode === pkg.shortCode;
            const includedItems = pricingModel.items.filter((it) => pkg.itemIds.includes(it.id));

            return (
              <div
                key={pkg.id}
                onClick={() => {
                  if (!isSelected) {
                    haptic('selection');
                    setSelectedCode(pkg.shortCode);
                  }
                }}
                className={`rounded-2xl border overflow-hidden transition-all cursor-pointer ${
                  isSelected ? theme.cardSelected : theme.card
                }`}
              >
                {/* Sample Mockup Preview (full uncropped view) */}
                {meta.image && (
                  <div className="bg-slate-950 border-b border-slate-500/15">
                    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10">
                      {(meta.badgeEn || meta.popular) ? (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            meta.popular
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-slate-800 text-slate-200 border border-white/10'
                          }`}
                        >
                          {isAm ? meta.badgeAm : meta.badgeEn}
                        </span>
                      ) : <span />}

                      {meta.demoUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openExternal(meta.demoUrl);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/90 text-white text-[11px] font-semibold border border-white/15"
                        >
                          <ExternalLink className="w-3 h-3 text-cyan-300" />
                          {isAm ? meta.demoLabelAm : meta.demoLabelEn}
                        </button>
                      )}
                    </div>
                    <div className="aspect-video w-full bg-slate-950 flex items-center justify-center overflow-hidden">
                      <SmartImage
                        src={meta.image}
                        alt={pkg.nameEn}
                        loading="eager"
                        decoding="sync"
                        retryKey={imgRetryKey}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                )}

                {/* Card Body */}
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold leading-snug">
                        {isAm ? pkg.nameAm : pkg.nameEn}
                      </h2>
                      <p className={`text-xs mt-0.5 leading-relaxed ${theme.muted}`}>
                        {isAm ? pkg.idealForAm : pkg.idealForEn}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-500/15">
                    <div className="font-mono text-xl font-extrabold text-cyan-600 dark:text-cyan-400">
                      {formatEtb(total)}
                    </div>
                    <div className={`inline-flex items-center gap-1 text-xs font-mono ${theme.muted}`}>
                      <Clock className="w-3.5 h-3.5 text-cyan-500" />
                      {isAm ? pkg.turnaroundAm : pkg.turnaroundEn}
                    </div>
                  </div>

                  {/* Expandable Included Items */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      haptic('light');
                      setExpandedCode(isExpanded ? null : pkg.shortCode);
                    }}
                    className={`w-full flex items-center justify-between py-2 px-3 rounded-xl border text-xs font-semibold ${theme.chip}`}
                  >
                    <span>
                      {isAm
                        ? `የተካተቱትን ይመልከቱ (${includedItems.length})`
                        : `See What's Included (${includedItems.length})`}
                    </span>
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {isExpanded && (
                    <ul className="space-y-2 pt-1 pb-1">
                      {includedItems.map((item) => (
                        <li key={item.id} className="flex items-start gap-2 text-xs">
                          <CheckCircle2 className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
                          <span>
                            {isAm ? item.nameAm : item.nameEn}
                            {item.isPerUnit ? ` (${pkg.qrStandQty} ${isAm ? 'ፍሬ' : 'pcs'})` : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Inline CTA for browser fallback & instant tap */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      haptic('medium');
                      setSelectedCode(pkg.shortCode);
                      setErrorMsg('');
                      setOrderSheetOpen(true);
                    }}
                    className={`w-full py-2.5 rounded-xl text-sm font-bold transition-colors ${
                      isSelected
                        ? 'bg-cyan-600 text-white'
                        : isDark
                          ? 'bg-slate-800 text-white hover:bg-slate-700'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    {isAm ? 'ይህን ፓኬጅ እዘዝ' : 'Order This Package'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Minimal Trust Strip */}
        <div className="grid grid-cols-3 gap-2 pt-2">
          <div className={`p-2.5 rounded-xl border text-center space-y-1 ${theme.chip}`}>
            <ShieldCheck className="w-4 h-4 mx-auto text-cyan-500" />
            <div className="text-[10px] font-semibold leading-tight">
              {isAm ? '1 ዓመት ሆስቲንግ' : '1-Yr Hosting'}
            </div>
          </div>
          <div className={`p-2.5 rounded-xl border text-center space-y-1 ${theme.chip}`}>
            <Zap className="w-4 h-4 mx-auto text-cyan-500" />
            <div className="text-[10px] font-semibold leading-tight">
              {isAm ? 'ፈጣን <1s' : '<1s Mobile'}
            </div>
          </div>
          <div className={`p-2.5 rounded-xl border text-center space-y-1 ${theme.chip}`}>
            <CreditCard className="w-4 h-4 mx-auto text-cyan-500" />
            <div className="text-[10px] font-semibold leading-tight">
              CBE · Telebirr
            </div>
          </div>
        </div>

        {/* Single Direct Contact Link */}
        <button
          type="button"
          onClick={() => openExternal(`https://t.me/${contact.username}`)}
          className={`w-full py-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 ${theme.chip}`}
        >
          <MessageCircle className="w-4 h-4 text-cyan-500" />
          {isAm ? `ጥያቄ አለዎት? @${contact.username} ያግኙን` : `Questions? Message @${contact.username}`}
        </button>
      </main>

      {/* Slide-Up 2-Field Order Sheet */}
      {orderSheetOpen && selectedPkg && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-sm">
          <div className={`w-full max-w-lg rounded-t-3xl border-t p-5 pb-7 space-y-4 shadow-2xl ${theme.sheet}`}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-cyan-500 uppercase font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isAm ? 'ፈጣን ትዕዛዝ' : 'Quick Order'}
                </div>
                <h3 className="text-lg font-extrabold leading-tight">
                  {isAm ? selectedPkg.nameAm : selectedPkg.nameEn}
                </h3>
                <div className="text-sm font-mono font-bold text-cyan-600 dark:text-cyan-400">
                  {formatEtb(calculatePackageTotal(pricingModel, selectedPkg))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOrderSheetOpen(false)}
                className={`p-2 rounded-xl border ${theme.chip}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitOrder} className="space-y-3">
              <div>
                <label className={`text-xs font-semibold flex items-center gap-1.5 mb-1.5 ${theme.muted}`}>
                  <Store className="w-3.5 h-3.5 text-cyan-500" />
                  {isAm ? 'የሬስቶራንት ወይም የካፌ ስም' : 'Restaurant / Café Name'}
                </label>
                <input
                  type="text"
                  required
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder={isAm ? 'ምሳሌ: ሉሲ ካፌ' : 'e.g. Lucy Café'}
                  className={`w-full px-3.5 py-3 rounded-xl border text-sm outline-none focus:border-cyan-500 ${theme.input}`}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className={`text-xs font-semibold flex items-center gap-1.5 ${theme.muted}`}>
                    <Phone className="w-3.5 h-3.5 text-cyan-500" />
                    {isAm ? 'ስልክ ቁጥር' : 'Phone Number'}
                  </label>
                  {typeof window !== 'undefined' && window?.Telegram?.WebApp?.requestContact && (
                    <button
                      type="button"
                      onClick={handleShareContact}
                      className="text-[11px] font-bold text-cyan-500"
                    >
                      {isAm ? 'ከቴሌግራም አጋራ' : 'Use Telegram Phone'}
                    </button>
                  )}
                </div>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0911 22 33 44"
                  className={`w-full px-3.5 py-3 rounded-xl border text-sm outline-none focus:border-cyan-500 ${theme.input}`}
                />
              </div>

              {errorMsg && (
                <div className="text-xs text-rose-400 bg-rose-950/30 border border-rose-800/50 px-3 py-2 rounded-lg">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-cyan-600 text-white font-extrabold text-sm disabled:opacity-60"
              >
                {submitting
                  ? isAm ? 'በመላክ ላይ...' : 'Submitting...'
                  : isAm ? 'ትዕዛዝ ላክ' : 'Submit Order Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
