'use client';

import { useState, useEffect, useRef } from 'react';
import { Loader2, ImageOff, RefreshCw } from 'lucide-react';

/**
 * Reusable image wrapper with shimmer loading state, subtle spinner,
 * automatic retry (helps Telegram WebView recover dropped images),
 * and clean error fallback.
 */
export default function SmartImage({
  src,
  alt = '',
  className = '',
  containerClassName = '',
  loading = 'lazy',
  decoding = 'async',
  retryKey = 0,
  onClick,
  showRetryButton = true,
}) {
  const imgRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const resolvedSrc =
    attempt === 0 && retryKey === 0
      ? src
      : `${src}${src.includes('?') ? '&' : '?'}_r=${retryKey}-${attempt}`;

  useEffect(() => {
    setFailed(false);
    // If browser already cached the image and it's complete, reveal immediately
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src, retryKey, attempt]);

  const handleLoad = () => {
    setLoaded(true);
    setFailed(false);
  };

  const handleError = () => {
    if (attempt < 2) {
      setTimeout(() => {
        setAttempt((a) => a + 1);
      }, 600);
    } else {
      setLoaded(false);
      setFailed(true);
    }
  };

  const handleManualRetry = (e) => {
    e.stopPropagation();
    setFailed(false);
    setLoaded(false);
    setAttempt((a) => a + 1);
  };

  return (
    <div className={`relative w-full h-full overflow-hidden ${containerClassName}`}>
      {/* Animated shimmer + spinner while image loads */}
      {!loaded && !failed && (
        <div
          className="absolute inset-0 z-0 flex items-center justify-center bg-slate-200/80 dark:bg-slate-800/80 animate-pulse"
          aria-hidden="true"
        >
          <Loader2 className="w-5 h-5 text-cyan-500 animate-spin opacity-80" />
        </div>
      )}

      {/* Clean retry fallback on error */}
      {failed && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100 dark:bg-slate-900 text-slate-400 p-3 text-center">
          <ImageOff className="w-5 h-5 opacity-70" />
          <span className="text-[11px] font-mono">Image slow to load</span>
          {showRetryButton && (
            <button
              type="button"
              onClick={handleManualRetry}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold bg-slate-800 text-cyan-300 border border-slate-700 hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Retry
            </button>
          )}
        </div>
      )}

      <img
        ref={imgRef}
        src={resolvedSrc}
        alt={alt}
        loading={loading}
        decoding={decoding}
        onLoad={handleLoad}
        onError={handleError}
        onClick={onClick}
        className={`${className} transition-opacity duration-300 ${
          loaded ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
