'use client';

import { useState, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle({ showLabel = false, className = '' }) {
  const [theme, setTheme] = useState('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stored = localStorage.getItem('hope_theme') || 'dark';
    setTheme(stored);
    if (stored === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  const applyTheme = (next) => {
    setTheme(next);
    localStorage.setItem('hope_theme', next);
    if (next === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  const toggle = (e) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    const rect = e.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const root = document.documentElement;
    root.style.setProperty('--vt-x', `${x}px`);
    root.style.setProperty('--vt-y', `${y}px`);
    root.style.setProperty('--vt-r', `${endRadius}px`);

    if (typeof document !== 'undefined' && document.startViewTransition) {
      try {
        document.startViewTransition(() => {
          flushSync(() => {
            applyTheme(next);
          });
        });
        return;
      } catch {}
    }

    // Pure CSS expanding circle fallback for browsers without View Transitions
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position: fixed;
      inset: 0;
      z-index: 99999;
      pointer-events: none;
      background: ${next === 'dark' ? '#070B16' : '#ffffff'};
      clip-path: circle(0px at ${x}px ${y}px);
      transition: clip-path 1200ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease;
    `;
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.style.clipPath = `circle(${endRadius}px at ${x}px ${y}px)`;
    });
    setTimeout(() => {
      applyTheme(next);
      overlay.style.opacity = '0';
      setTimeout(() => overlay.remove(), 320);
    }, 900);
  };

  const isDark = mounted ? theme === 'dark' : true;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`group inline-flex items-center gap-2 p-2 rounded-xl border transition-all duration-200 cursor-pointer select-none shadow-sm ${
        isDark
          ? 'bg-slate-900 hover:bg-slate-800 text-slate-100 border-slate-700/80 shadow-black/20 hover:border-amber-400/50'
          : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 shadow-slate-200/50 hover:border-cyan-500/50'
      } ${className}`}
    >
      <div className="w-5 h-5 flex items-center justify-center shrink-0">
        {isDark ? (
          <Sun className="w-4 h-4 text-amber-400 fill-amber-400/30 drop-shadow-[0_0_8px_rgba(251,191,36,0.85)] transition-transform duration-300 group-hover:rotate-45" />
        ) : (
          <Moon className="w-4 h-4 text-cyan-600 fill-cyan-500/20 drop-shadow-[0_0_6px_rgba(6,182,212,0.6)] transition-transform duration-300 group-hover:-rotate-12" />
        )}
      </div>

      {showLabel && (
        <span className="text-xs font-mono font-semibold tracking-wide">
          {isDark ? 'Light Mode' : 'Dark Mode'}
        </span>
      )}
    </button>
  );
}
