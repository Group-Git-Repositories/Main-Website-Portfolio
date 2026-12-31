'use client';

import { useState, useEffect } from 'react';
import {
  Mail,
  Phone,
  Building,
  Clock,
  DollarSign,
  Send,
  Globe,
  CheckCircle2,
  Trash2,
  Package,
  Hash,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

const STATUS_STYLES = {
  New: 'bg-cyan-950 text-cyan-300 border-cyan-800',
  Contacted: 'bg-amber-950 text-amber-300 border-amber-800',
  Closed: 'bg-emerald-950 text-emerald-300 border-emerald-800',
};

const STATUS_OPTIONS = ['New', 'Contacted', 'Closed'];

function parseLegacyMessage(inq) {
  if (Array.isArray(inq.selectedItems) && inq.selectedItems.length > 0) {
    return { items: inq.selectedItems, note: inq.message || '' };
  }
  const msg = inq.message || '';
  const marker = 'Selected items:';
  if (msg.includes(marker)) {
    const [before, after] = msg.split(marker);
    const items = after
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return { items, note: before.replace('Client details:', '').trim() };
  }
  return { items: [], note: msg };
}

export default function InquiriesAdminPage() {
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [busyId, setBusyId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch('/api/inquiries', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          setInquiries(Array.isArray(json) ? json : []);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  async function handleStatusChange(id, newStatus) {
    setBusyId(id);
    try {
      const res = await fetch('/api/inquiries', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: newStatus }),
      });
      if (res.ok) {
        setInquiries((prev) =>
          prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
        );
      }
    } catch (err) {
      console.error('Status update failed:', err);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this inquiry permanently?')) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/inquiries?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setInquiries((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      console.error('Delete failed:', err);
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return <div className="text-cyan-400 font-mono text-xs">LOADING CLIENT INQUIRIES...</div>;
  }

  const filtered =
    filter === 'All'
      ? inquiries
      : inquiries.filter((i) => (i.status || 'New') === filter);

  const counts = {
    All: inquiries.length,
    New: inquiries.filter((i) => (i.status || 'New') === 'New').length,
    Contacted: inquiries.filter((i) => i.status === 'Contacted').length,
    Closed: inquiries.filter((i) => i.status === 'Closed').length,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Client Inquiries & Orders
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-mono mt-1">
            Leads received from the website and the public Telegram bot.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {['All', ...STATUS_OPTIONS].map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/60'
                    : 'bg-[#0E1626] text-slate-400 border-slate-800 hover:border-slate-700 hover:text-white'
                }`}
              >
                {tab} ({counts[tab]})
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#0E1626] border border-slate-800 text-slate-400 text-xs font-mono">
          {inquiries.length === 0
            ? 'No client inquiries received yet. Submit an order through Telegram or the website to test.'
            : `No inquiries with status "${filter}".`}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((inq) => {
            const status = inq.status || 'New';
            const isTelegram = inq.source === 'telegram-public-bot';
            const tgHandle = inq.telegramHandle || (isTelegram && String(inq.phone || '').startsWith('@') ? inq.phone : '');
            const tgLink = tgHandle && tgHandle.startsWith('@') ? `https://t.me/${tgHandle.slice(1)}` : null;
            const phoneDisplay = isTelegram && String(inq.phone || '').startsWith('@') ? '' : inq.phone;
            const { items, note } = parseLegacyMessage(inq);
            const isExpanded = expandedId === inq.id;

            return (
              <div
                key={inq.id}
                className={`rounded-2xl bg-[#0E1626] border transition-colors shadow-sm overflow-hidden ${
                  isExpanded ? 'border-cyan-500/60' : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Compact Summary Row (Always Visible — Click to Toggle) */}
                <button
                  type="button"
                  onClick={() => setExpandedId((cur) => (cur === inq.id ? null : inq.id))}
                  className="w-full p-4 sm:p-5 flex items-center justify-between gap-4 text-left"
                >
                  <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4">
                    <div className="min-w-0 sm:w-52 shrink-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-white truncate">
                          {inq.company || inq.name}
                        </h3>
                        {inq.orderRef && (
                          <span className="hidden md:inline-flex items-center gap-0.5 text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-900 text-cyan-400 border border-slate-800 shrink-0">
                            {inq.orderRef}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {new Date(inq.receivedAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono min-w-0">
                      <span className="text-slate-300 truncate max-w-[220px]">
                        {inq.projectRef || 'Custom Setup'}
                      </span>
                      <span className="text-emerald-300 font-semibold shrink-0">
                        {inq.budget || 'Unspecified'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className={`text-[11px] font-mono px-2.5 py-0.5 rounded-md border font-semibold ${STATUS_STYLES[status] || STATUS_STYLES.New}`}>
                      {status}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-cyan-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {/* Expanded Details Panel */}
                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-4 border-t border-slate-800/80 space-y-4">
                    {/* Badges & Contact Links */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full border ${
                          isTelegram
                            ? 'bg-sky-950 text-sky-300 border-sky-800'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        {isTelegram ? <Send className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
                        {isTelegram ? 'Telegram Bot' : 'Website'}
                      </span>
                      {inq.orderRef && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700">
                          <Hash className="w-2.5 h-2.5 text-cyan-400" />
                          {inq.orderRef}
                        </span>
                      )}
                    </div>

                    <div className="text-xs text-slate-400 font-mono flex flex-wrap items-center gap-x-4 gap-y-1.5">
                      {inq.company && inq.name && (
                        <span className="flex items-center gap-1.5">
                          <Building className="w-3.5 h-3.5 text-violet-400" />
                          {inq.name}
                        </span>
                      )}
                      {phoneDisplay && (
                        <a
                          href={`tel:${phoneDisplay}`}
                          className="flex items-center gap-1.5 text-emerald-300 hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-400" />
                          {phoneDisplay}
                        </a>
                      )}
                      {tgHandle && (
                        tgLink ? (
                          <a
                            href={tgLink}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 text-sky-300 hover:underline"
                          >
                            <Send className="w-3.5 h-3.5 text-sky-400" />
                            {tgHandle}
                          </a>
                        ) : (
                          <span className="flex items-center gap-1.5">
                            <Send className="w-3.5 h-3.5 text-sky-400" />
                            {tgHandle}
                          </span>
                        )
                      )}
                      {inq.email && (
                        <a
                          href={`mailto:${inq.email}`}
                          className="flex items-center gap-1.5 text-cyan-300 hover:underline"
                        >
                          <Mail className="w-3.5 h-3.5 text-cyan-400" />
                          {inq.email}
                        </a>
                      )}
                    </div>

                    {/* Structured metrics */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                      <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                        <span className="text-slate-500 flex items-center gap-1.5 mb-1">
                          <Package className="w-3.5 h-3.5 text-cyan-400" />
                          Package / Scope
                        </span>
                        <span className="text-white font-semibold text-sm">
                          {inq.projectRef || 'Custom Setup'}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                        <span className="text-slate-500 flex items-center gap-1.5 mb-1">
                          <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                          Estimated Price
                        </span>
                        <span className="text-emerald-300 font-semibold text-sm">
                          {inq.budget || 'Unspecified'}
                        </span>
                      </div>
                      <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80">
                        <span className="text-slate-500 flex items-center gap-1.5 mb-1">
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                          Target Timeline
                        </span>
                        <span className="text-white font-semibold text-sm">
                          {inq.timeline || 'Flexible'}
                        </span>
                      </div>
                    </div>

                    {/* Included items list */}
                    {items.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/70 space-y-2">
                        <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                          Included Items ({items.length})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {items.map((it, idx) => (
                            <div key={idx} className="flex items-start gap-2 text-xs text-slate-200">
                              <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                              <span>{it}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Optional extra note */}
                    {note && note !== 'Ordered ' + (inq.projectRef || '') + ' via Telegram Public Bot.' && (
                      <div className="text-xs text-slate-300 bg-slate-950/50 p-3 rounded-xl border border-slate-800/60">
                        <span className="text-slate-500 font-mono block mb-1">Client Note:</span>
                        {note}
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
                      <div className="flex flex-wrap items-center gap-2">
                        {STATUS_OPTIONS.map((opt) => {
                          const active = status === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={busyId === inq.id || active}
                              onClick={() => handleStatusChange(inq.id, opt)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-all disabled:opacity-50 ${
                                active
                                  ? STATUS_STYLES[opt] + ' cursor-default font-bold'
                                  : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white hover:border-slate-500'
                              }`}
                            >
                              {opt === 'New' ? 'Mark New' : opt === 'Contacted' ? 'Mark Contacted' : 'Mark Closed'}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={busyId === inq.id}
                        onClick={() => handleDelete(inq.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border border-rose-900/70 bg-rose-950/40 text-rose-300 hover:bg-rose-900/50 transition-colors disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
