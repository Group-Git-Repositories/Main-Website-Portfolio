'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Inbox,
  Minus,
  Phone,
  Plus,
  Save,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { calculatePackageTotal, calculateSelectionTotal, formatEtb } from '../../lib/pricing';

function getInitData() {
  if (typeof window === 'undefined') return '';
  return window?.Telegram?.WebApp?.initData || '';
}

function haptic(type = 'light') {
  try {
    const h = window?.Telegram?.WebApp?.HapticFeedback;
    if (!h) return;
    if (type === 'success' || type === 'error' || type === 'warning') h.notificationOccurred(type);
    else if (type === 'selection') h.selectionChanged();
    else h.impactOccurred(type);
  } catch {}
}

function parseItems(inq) {
  if (Array.isArray(inq.selectedItems) && inq.selectedItems.length > 0) return inq.selectedItems;
  const msg = inq.message || '';
  if (msg.includes('Selected items:')) {
    return msg.split('Selected items:')[1].split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

export default function AdminTelegramMiniApp() {
  const [isDark, setIsDark] = useState(true);
  const [tab, setTab] = useState('calc'); // 'calc' | 'pricing' | 'inquiries'
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [toast, setToast] = useState('');
  const [actor, setActor] = useState(null);

  const [pricingModel, setPricingModel] = useState(null);
  const [inquiries, setInquiries] = useState([]);

  // Calculator state
  const [calcIds, setCalcIds] = useState([]);
  const [calcQrQty, setCalcQrQty] = useState(0);
  const [presetName, setPresetName] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);

  // Pricing editor state
  const [priceDrafts, setPriceDrafts] = useState({});
  const [activePkgId, setActivePkgId] = useState('pkg-standard-restaurant');
  const [busyKey, setBusyKey] = useState('');

  // Inquiries state
  const [inqFilter, setInqFilter] = useState('All');
  const [expandedInqId, setExpandedInqId] = useState(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 2400);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/telegram/admin-app', {
        cache: 'no-store',
        headers: { 'x-telegram-init-data': getInitData() },
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setAuthError(json.error || 'Unauthorized');
        return;
      }
      setActor(json.actor);
      setPricingModel(json.pricingModel);
      setInquiries(json.inquiries || []);
      const drafts = {};
      for (const it of json.pricingModel.items || []) {
        drafts[it.id] = String(it.unitPrice);
      }
      setPriceDrafts(drafts);
      if (json.pricingModel.packages?.[1]) {
        setActivePkgId(json.pricingModel.packages[1].id);
      }
    } catch {
      setAuthError('Failed to connect to server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const t = params.get('tab');
      if (t === 'calc' || t === 'pricing' || t === 'inquiries') {
        setTab(t);
      }
    }
    const tg = window?.Telegram?.WebApp;
    if (tg) {
      try {
        tg.ready();
        tg.expand();
        setIsDark(tg.colorScheme === 'dark');
        tg.onEvent?.('themeChanged', () => setIsDark(tg.colorScheme === 'dark'));
      } catch {}
    }
    loadData();
  }, [loadData]);

  async function apiAction(payload, busyTag = '') {
    setBusyKey(busyTag || payload.action);
    try {
      const res = await fetch('/api/telegram/admin-app', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-telegram-init-data': getInitData(),
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        showToast(json.error || 'Action failed');
        haptic('error');
        return null;
      }
      if (json.pricingModel) {
        setPricingModel(json.pricingModel);
        const drafts = {};
        for (const it of json.pricingModel.items || []) drafts[it.id] = String(it.unitPrice);
        setPriceDrafts(drafts);
      }
      return json;
    } catch {
      showToast('Network error');
      haptic('error');
      return null;
    } finally {
      setBusyKey('');
    }
  }

  function toggleCalcItem(item) {
    haptic('selection');
    setCalcIds((prev) => {
      if (prev.includes(item.id)) return prev.filter((id) => id !== item.id);
      let next = [...prev];
      if (item.group === 'language' || item.group === 'core') {
        const groupIds = new Set(pricingModel.items.filter((i) => i.group === item.group).map((i) => i.id));
        next = next.filter((id) => !groupIds.has(id));
      }
      return [...next, item.id];
    });
  }

  function adjustCalcQr(delta) {
    haptic('light');
    setCalcQrQty((prev) => {
      const next = Math.max(0, Math.min(200, prev + delta));
      setCalcIds((ids) => {
        const without = ids.filter((id) => id !== 'qr_stand');
        return next > 0 ? [...without, 'qr_stand'] : without;
      });
      return next;
    });
  }

  const calcTotal = useMemo(() => {
    if (!pricingModel) return 0;
    return calculateSelectionTotal(pricingModel, calcIds, calcQrQty);
  }, [pricingModel, calcIds, calcQrQty]);

  async function handleCopyQuote() {
    if (!pricingModel) return;
    const lines = ['ROHA Dev — Custom Website Quote', ''];
    for (const item of pricingModel.items) {
      if (!calcIds.includes(item.id)) continue;
      if (item.isPerUnit) {
        if (calcQrQty > 0) lines.push(`• ${item.nameEn} × ${calcQrQty} — ${formatEtb(item.unitPrice * calcQrQty)}`);
      } else {
        lines.push(`• ${item.nameEn} — ${formatEtb(item.unitPrice)}`);
      }
    }
    lines.push('', `Total: ${formatEtb(calcTotal)}`, 'Phone: +251 980717219', 'Telegram: @ROHAD_59');
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      haptic('success');
      showToast('Quote copied!');
    } catch {
      showToast('Copy not supported in this view');
    }
  }

  async function handleSavePreset(e) {
    e.preventDefault();
    if (!presetName.trim()) return;
    setSavingPreset(true);
    const res = await apiAction(
      { action: 'save_preset', name: presetName.trim(), itemIds: calcIds, qrStandQty: calcQrQty },
      'save_preset'
    );
    setSavingPreset(false);
    if (res) {
      setPresetName('');
      haptic('success');
      showToast('Preset saved');
    }
  }

  const theme = isDark
    ? {
        bg: 'bg-[#070B16] text-slate-100',
        card: 'bg-[#0E1626] border-slate-800',
        muted: 'text-slate-400',
        chip: 'bg-slate-900 border-slate-800 text-slate-300',
        input: 'bg-slate-950 border-slate-700 text-white placeholder-slate-500',
        nav: 'bg-[#070B16]/95 border-slate-800',
      }
    : {
        bg: 'bg-slate-50 text-slate-900',
        card: 'bg-white border-slate-200',
        muted: 'text-slate-600',
        chip: 'bg-slate-100 border-slate-200 text-slate-700',
        input: 'bg-white border-slate-300 text-slate-900 placeholder-slate-400',
        nav: 'bg-white/95 border-slate-200',
      };

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${theme.bg}`}>
        <div className="text-xs font-mono text-cyan-500">LOADING ADMIN APP...</div>
      </div>
    );
  }

  if (authError) {
    return (
      <div className={`min-h-screen flex items-center justify-center p-6 ${theme.bg}`}>
        <div className={`max-w-sm w-full rounded-2xl border p-6 text-center space-y-3 ${theme.card}`}>
          <ShieldAlert className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="font-bold text-base">Admin Access Required</h1>
          <p className={`text-xs ${theme.muted}`}>{authError}</p>
        </div>
      </div>
    );
  }

  const filteredInq =
    inqFilter === 'All'
      ? inquiries
      : inquiries.filter((i) => (i.status || 'New') === inqFilter);
  const newCount = inquiries.filter((i) => (i.status || 'New') === 'New').length;
  const activePkg = pricingModel.packages.find((p) => p.id === activePkgId) || pricingModel.packages[0];

  return (
    <div className={`min-h-screen pb-24 ${theme.bg}`}>
      {/* Header */}
      <header className={`sticky top-0 z-20 backdrop-blur-md border-b px-4 py-3 ${theme.nav}`}>
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <div>
            <div className="font-extrabold text-sm leading-tight">ROHA Dev Admin</div>
            <div className={`text-[11px] font-mono ${theme.muted}`}>
              {actor?.name || 'Team'} · Live Sync
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              haptic('light');
              loadData();
            }}
            className={`p-2 rounded-xl border ${theme.chip}`}
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-cyan-600 text-white text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}

      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {/* ================= TAB 1: CALCULATOR ================= */}
        {tab === 'calc' && (
          <div className="space-y-4">
            {/* Sticky Total Card */}
            <div className="rounded-2xl bg-slate-900 text-white border border-cyan-500/40 p-4 space-y-3 shadow-md">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-400">
                  Live Quote Total
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {calcIds.length} selected
                </span>
              </div>
              <div className="text-3xl font-extrabold font-mono">{formatEtb(calcTotal)}</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyQuote}
                  className="py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <ClipboardCopy className="w-3.5 h-3.5" />
                  Copy Quote
                </button>
                <button
                  type="button"
                  onClick={() => {
                    haptic('light');
                    setCalcIds([]);
                    setCalcQrQty(0);
                  }}
                  className="py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold"
                >
                  Clear All
                </button>
              </div>
            </div>

            {/* Quick Start Package Chips */}
            <div className="grid grid-cols-3 gap-2">
              {pricingModel.packages.map((pkg) => (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => {
                    haptic('selection');
                    setCalcIds([...pkg.itemIds]);
                    setCalcQrQty(pkg.qrStandQty || 0);
                  }}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold truncate ${theme.chip}`}
                >
                  {pkg.nameEn.split(' ')[0]}
                </button>
              ))}
            </div>

            {/* 12 Modular Item Toggles */}
            <div className={`rounded-2xl border divide-y divide-slate-500/15 overflow-hidden ${theme.card}`}>
              {pricingModel.items.map((item) => {
                if (item.isPerUnit) {
                  return (
                    <div key={item.id} className="p-3 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold">
                          {item.num}. {item.nameEn}
                        </div>
                        <div className={`text-[11px] font-mono ${theme.muted}`}>
                          {formatEtb(item.unitPrice)} / pc · {formatEtb(item.unitPrice * calcQrQty)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustCalcQr(-5)}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono font-bold ${theme.chip}`}
                        >
                          -5
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustCalcQr(-1)}
                          className={`p-1.5 rounded-lg border ${theme.chip}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center font-mono text-xs font-bold">{calcQrQty}</span>
                        <button
                          type="button"
                          onClick={() => adjustCalcQr(1)}
                          className={`p-1.5 rounded-lg border ${theme.chip}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustCalcQr(5)}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] font-mono font-bold ${theme.chip}`}
                        >
                          +5
                        </button>
                      </div>
                    </div>
                  );
                }

                const on = calcIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCalcItem(item)}
                    className={`w-full p-3 flex items-center justify-between gap-3 text-left transition-colors ${
                      on ? (isDark ? 'bg-cyan-500/10' : 'bg-cyan-50') : ''
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${on ? 'text-cyan-500' : 'text-slate-500/40'}`}
                      />
                      <span className="text-xs font-semibold truncate">
                        {item.num}. {item.nameEn}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold shrink-0 text-cyan-600 dark:text-cyan-400">
                      {item.unitPrice.toLocaleString('en-US')}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Save Preset */}
            <form onSubmit={handleSavePreset} className={`p-3 rounded-2xl border flex gap-2 ${theme.card}`}>
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Save quote preset name..."
                className={`flex-1 px-3 py-2 rounded-xl border text-xs outline-none focus:border-cyan-500 ${theme.input}`}
              />
              <button
                type="submit"
                disabled={savingPreset || !presetName.trim()}
                className="px-3.5 py-2 rounded-xl bg-cyan-600 text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                Save
              </button>
            </form>

            {/* Saved Presets List */}
            {(pricingModel.presets || []).length > 0 && (
              <div className={`rounded-2xl border p-3 space-y-2 ${theme.card}`}>
                <div className={`text-[11px] font-mono uppercase tracking-wider ${theme.muted}`}>
                  Saved Presets
                </div>
                {pricingModel.presets.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        haptic('selection');
                        setCalcIds([...p.itemIds]);
                        setCalcQrQty(p.qrStandQty || 0);
                        showToast(`Loaded "${p.name}"`);
                      }}
                      className={`flex-1 text-left px-3 py-2 rounded-xl border text-xs font-semibold flex justify-between ${theme.chip}`}
                    >
                      <span className="truncate">{p.name}</span>
                      <span className="font-mono text-cyan-500 ml-2">
                        {formatEtb(calculateSelectionTotal(pricingModel, p.itemIds, p.qrStandQty))}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await apiAction({ action: 'delete_preset', presetId: p.id }, `del_${p.id}`);
                        if (r) showToast('Preset deleted');
                      }}
                      className="p-2 rounded-xl border border-rose-900/50 text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: PRICING ================= */}
        {tab === 'pricing' && (
          <div className="space-y-4">
            {/* Quick Controls */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyKey === 'toggle_visibility'}
                onClick={async () => {
                  const r = await apiAction({ action: 'toggle_visibility' });
                  if (r) {
                    haptic('success');
                    showToast(r.pricingModel.showPricesOnWebsite ? 'Website prices SHOWN' : 'Website prices HIDDEN');
                  }
                }}
                className={`py-3 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 ${theme.card}`}
              >
                {pricingModel.showPricesOnWebsite ? (
                  <>
                    <Eye className="w-4 h-4 text-emerald-500" />
                    Site Prices: ON
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4 text-amber-500" />
                    Site Prices: OFF
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={busyKey === 'export_telegram'}
                onClick={async () => {
                  const r = await apiAction({ action: 'export_telegram' });
                  if (r) {
                    haptic('success');
                    showToast('Excel sent to your Telegram!');
                  }
                }}
                className="py-3 px-3 rounded-xl bg-cyan-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Download className="w-4 h-4" />
                {busyKey === 'export_telegram' ? 'Sending...' : 'Send Excel'}
              </button>
            </div>

            {/* Live Package Totals */}
            <div className={`rounded-2xl border p-3.5 space-y-2 ${theme.card}`}>
              <div className={`text-[11px] font-mono uppercase tracking-wider ${theme.muted}`}>
                Live Package Totals
              </div>
              {pricingModel.packages.map((pkg) => (
                <div key={pkg.id} className="flex items-center justify-between text-xs py-1">
                  <span className="font-semibold">{pkg.nameEn}</span>
                  <span className="font-mono font-bold text-cyan-500">
                    {formatEtb(calculatePackageTotal(pricingModel, pkg))}
                  </span>
                </div>
              ))}
            </div>

            {/* Edit 12 Unit Prices */}
            <div className={`rounded-2xl border divide-y divide-slate-500/15 overflow-hidden ${theme.card}`}>
              {pricingModel.items.map((item) => {
                const draft = priceDrafts[item.id] ?? String(item.unitPrice);
                const changed = String(item.unitPrice) !== draft.trim();
                return (
                  <div key={item.id} className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">
                        {item.num}. {item.nameEn}
                      </div>
                      <div className={`text-[10px] font-mono ${theme.muted}`}>
                        {item.isPerUnit ? 'Per stand' : item.group}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min="0"
                        value={draft}
                        onChange={(e) => setPriceDrafts((d) => ({ ...d, [item.id]: e.target.value }))}
                        className={`w-24 px-2.5 py-1.5 rounded-lg border text-xs font-mono text-right outline-none focus:border-cyan-500 ${theme.input}`}
                      />
                      <button
                        type="button"
                        disabled={!changed || busyKey === `price_${item.id}`}
                        onClick={async () => {
                          const r = await apiAction(
                            { action: 'update_item_price', itemId: item.id, newPrice: Number(draft) },
                            `price_${item.id}`
                          );
                          if (r) {
                            haptic('success');
                            showToast(`Updated #${item.num}`);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-600 text-white text-[11px] font-bold disabled:opacity-30"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Package Item Membership Editor */}
            {activePkg && (
              <div className={`rounded-2xl border p-3.5 space-y-3 ${theme.card}`}>
                <div className="flex gap-1.5">
                  {pricingModel.packages.map((pkg) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => {
                        haptic('selection');
                        setActivePkgId(pkg.id);
                      }}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold border truncate ${
                        pkg.id === activePkg.id
                          ? 'bg-cyan-600 text-white border-cyan-600'
                          : theme.chip
                      }`}
                    >
                      {pkg.nameEn.split(' ')[0]}
                    </button>
                  ))}
                </div>
                <div className="space-y-1.5">
                  {pricingModel.items.map((item) => {
                    const on = activePkg.itemIds.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={async () => {
                          const r = await apiAction(
                            { action: 'toggle_pkg_item', pkgId: activePkg.id, itemId: item.id },
                            `tog_${item.id}`
                          );
                          if (r) haptic('selection');
                        }}
                        className={`w-full px-3 py-2 rounded-xl border text-xs flex items-center justify-between ${
                          on ? (isDark ? 'bg-cyan-500/10 border-cyan-500/40' : 'bg-cyan-50 border-cyan-500/40') : theme.chip
                        }`}
                      >
                        <span className="truncate">
                          {item.num}. {item.nameEn}
                        </span>
                        <CheckCircle2 className={`w-4 h-4 shrink-0 ${on ? 'text-cyan-500' : 'text-slate-500/30'}`} />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: INQUIRIES ================= */}
        {tab === 'inquiries' && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {['All', 'New', 'Contacted', 'Closed'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => {
                    haptic('selection');
                    setInqFilter(f);
                  }}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-mono font-semibold shrink-0 ${
                    inqFilter === f
                      ? 'bg-cyan-600 text-white border-cyan-600'
                      : theme.chip
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {filteredInq.length === 0 ? (
              <div className={`p-8 text-center rounded-2xl border text-xs font-mono ${theme.card} ${theme.muted}`}>
                No inquiries in &ldquo;{inqFilter}&rdquo;.
              </div>
            ) : (
              filteredInq.map((inq) => {
                const status = inq.status || 'New';
                const tgHandle = inq.telegramHandle || (String(inq.phone || '').startsWith('@') ? inq.phone : '');
                const phoneVal = String(inq.phone || '').startsWith('@') ? '' : inq.phone;
                const items = parseItems(inq);
                const isExpanded = expandedInqId === inq.id;

                return (
                  <div
                    key={inq.id}
                    className={`rounded-2xl border overflow-hidden transition-colors ${
                      isExpanded ? 'border-cyan-500/60' : ''
                    } ${theme.card}`}
                  >
                    {/* Compact clickable row */}
                    <button
                      type="button"
                      onClick={() => {
                        haptic('selection');
                        setExpandedInqId((cur) => (cur === inq.id ? null : inq.id));
                      }}
                      className="w-full p-3.5 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm truncate">
                          {inq.company || inq.name}
                        </div>
                        <div className={`text-[11px] font-mono truncate mt-0.5 ${theme.muted}`}>
                          {inq.projectRef || 'Custom'} · <span className="text-cyan-500 font-semibold">{inq.budget || '—'}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-500 border border-cyan-500/30">
                          {status}
                        </span>
                        {isExpanded ? (
                          <ChevronUp className="w-4 h-4 text-cyan-500" />
                        ) : (
                          <ChevronDown className={`w-4 h-4 ${theme.muted}`} />
                        )}
                      </div>
                    </button>

                    {/* Expanded details */}
                    {isExpanded && (
                      <div className="px-3.5 pb-3.5 pt-3 border-t border-slate-500/15 space-y-3">
                        <div className={`text-[11px] font-mono ${theme.muted}`}>
                          {inq.orderRef ? `${inq.orderRef} · ` : ''}
                          {new Date(inq.receivedAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>

                        <div className="flex flex-wrap gap-2 text-xs font-mono">
                          {phoneVal && (
                            <a
                              href={`tel:${phoneVal}`}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-emerald-500 ${theme.chip}`}
                            >
                              <Phone className="w-3 h-3" />
                              {phoneVal}
                            </a>
                          )}
                          {tgHandle && tgHandle.startsWith('@') && (
                            <a
                              href={`https://t.me/${tgHandle.slice(1)}`}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-sky-400 ${theme.chip}`}
                            >
                              <Send className="w-3 h-3" />
                              {tgHandle}
                            </a>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                          <div className={`p-2 rounded-lg border ${theme.chip}`}>
                            <span className={`block text-[10px] ${theme.muted}`}>Package</span>
                            <span className="font-bold">{inq.projectRef || 'Custom'}</span>
                          </div>
                          <div className={`p-2 rounded-lg border ${theme.chip}`}>
                            <span className={`block text-[10px] ${theme.muted}`}>Timeline</span>
                            <span className="font-bold">{inq.timeline || 'Flexible'}</span>
                          </div>
                        </div>

                        {items.length > 0 && (
                          <div className={`text-[11px] space-y-1 ${theme.muted}`}>
                            {items.map((it, idx) => (
                              <div key={idx}>• {it}</div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-500/15">
                          <div className="flex gap-1.5">
                            {['New', 'Contacted', 'Closed'].map((opt) => (
                              <button
                                key={opt}
                                type="button"
                                disabled={status === opt || busyKey === `st_${inq.id}`}
                                onClick={async () => {
                                  const r = await apiAction(
                                    { action: 'update_inquiry_status', id: inq.id, status: opt },
                                    `st_${inq.id}`
                                  );
                                  if (r) {
                                    setInquiries((prev) =>
                                      prev.map((x) => (x.id === inq.id ? { ...x, status: opt } : x))
                                    );
                                    haptic('success');
                                  }
                                }}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${
                                  status === opt ? 'bg-cyan-600 text-white border-cyan-600' : theme.chip
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm('Delete this inquiry?')) return;
                              const r = await apiAction({ action: 'delete_inquiry', id: inq.id }, `del_${inq.id}`);
                              if (r) {
                                setInquiries((prev) => prev.filter((x) => x.id !== inq.id));
                                setExpandedInqId(null);
                                haptic('warning');
                              }
                            }}
                            className="p-1.5 rounded-lg border border-rose-900/50 text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </main>

      {/* Bottom 4-Tab Navigation */}
      <nav className={`fixed bottom-0 inset-x-0 z-30 border-t backdrop-blur-md ${theme.nav}`}>
        <div className="max-w-lg mx-auto grid grid-cols-4 h-16">
          {[
            { id: 'calc', label: 'Calculator', Icon: Calculator },
            { id: 'pricing', label: 'Pricing', Icon: SlidersHorizontal },
            { id: 'inquiries', label: newCount > 0 ? `Inquiries (${newCount})` : 'Inquiries', Icon: Inbox },
          ].map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  haptic('selection');
                  setTab(id);
                }}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors ${
                  active ? 'text-cyan-500' : theme.muted
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-0.5">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              haptic('light');
              const adminUrl = 'https://main-website-portfolio-sandy.vercel.app/admin/login';
              const tg = window?.Telegram?.WebApp;
              if (tg?.openLink) {
                tg.openLink(adminUrl);
              } else {
                window.open(adminUrl, '_blank', 'noopener,noreferrer');
              }
            }}
            className={`flex flex-col items-center justify-center gap-1 text-[10px] sm:text-[11px] font-bold transition-colors hover:text-cyan-500 ${theme.muted}`}
          >
            <ExternalLink className="w-5 h-5" />
            <span className="truncate max-w-full px-0.5">Admin Site</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
