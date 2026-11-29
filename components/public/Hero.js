'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  CheckCircle2,
  Zap,
  QrCode,
} from 'lucide-react';
import Button from '../ui/Button';

// 4 Synchronized Slides for the Restaurant Journey
const SLIDES = {
  light: [
    {
      id: 'menu',
      src: '/hero/light-menu.png',
      alt: 'R&S Restaurant Digital QR Menu on smartphone',
    },
    {
      id: 'reservation',
      src: '/hero/light-reservation.png',
      alt: 'R&S Restaurant Table Reservation on smartphone',
    },
    {
      id: 'story',
      src: '/hero/light-story.png',
      alt: 'R&S Restaurant Heritage & Ambience on smartphone',
    },
    {
      id: 'admin',
      src: '/hero/light-admin.png',
      alt: 'R&S Restaurant Admin Management Dashboard on laptop',
    },
  ],
  dark: [
    {
      id: 'menu',
      src: '/hero/dark-menu.png',
      alt: 'R&S Restaurant Evening Digital QR Menu on smartphone',
    },
    {
      id: 'reservation',
      src: '/hero/dark-reservation.png',
      alt: 'R&S Restaurant Evening Table Reservation on smartphone',
    },
    {
      id: 'story',
      src: '/hero/dark-story.png',
      alt: 'R&S Restaurant Evening Heritage & Ambience on smartphone',
    },
    {
      id: 'admin',
      src: '/hero/dark-admin.png',
      alt: 'R&S Restaurant Evening Admin Portal on laptop',
    },
  ],
};

const SLIDE_DURATION = 5500; // 5.5 seconds per slide

export default function Hero({ hero, company, onOpenQuote }) {
  const [mounted, setMounted] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);

  const headline =
    hero?.headline || 'Boost Your Restaurant Sales With Instant Digital Menus & Websites';
  const subheadline =
    hero?.subheadline ||
    'We build ultra-fast restaurant websites and digital QR menus that open in under 1 second on any smartphone. Let customers browse your fasting (የጾም) and non-fasting dishes, book tables, and order directly on WhatsApp or Telegram.';

  // Responsive Metrics (Adapts gracefully between mobile & desktop)
  const metrics = [
    { label: 'Mobile Speed', shortLabel: 'Speed', fullValue: 'Instant (< 1s)', shortValue: '< 1s', icon: Zap },
    { label: 'Delivery Time', shortLabel: 'Delivery', fullValue: '7–14 Days', shortValue: '7–14 Days', icon: CheckCircle2 },
    { label: 'QR Menus', shortLabel: 'QR Menus', fullValue: 'Contactless', shortValue: 'Contactless', icon: QrCode },
  ];

  useEffect(() => {
    setMounted(true);
  }, []);

  // Smooth Auto-scroll Carousel Interval
  useEffect(() => {
    if (!mounted) return;

    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % 4);
    }, SLIDE_DURATION);

    return () => clearInterval(timer);
  }, [mounted]);

  const handleSmoothScroll = (e, id) => {
    if (e && e.preventDefault) e.preventDefault();
    const element = document.querySelector(id);
    if (element) {
      const offset = 80;
      const bodyRect = document.body.getBoundingClientRect().top;
      const elementRect = element.getBoundingClientRect().top;
      const elementPosition = elementRect - bodyRect;
      const offsetPosition = elementPosition - offset;

      window.scrollTo({
        top: offsetPosition,
        behavior: 'smooth',
      });
    } else {
      window.location.hash = id;
    }
  };

  return (
    <section
      className="relative w-full lg:h-[calc(100vh-4.5rem)] flex items-start lg:items-center overflow-hidden bg-white dark:bg-[#070B16] transition-colors duration-300 pt-3 pb-7 sm:pt-6 sm:pb-10 lg:py-0"
    >
      {/* =========================================================================
          BACKGROUND CAROUSEL
          - Mobile: Extends down to the top edge of the CTA buttons (h-[285px]-h-[295px])
          - Desktop: Full-height right-side showcase lowered slightly so top elements are fully visible
          ========================================================================= */}
      <div
        className="absolute top-0 inset-x-0 h-[285px] xs:h-[295px] sm:h-[310px] md:h-[330px] lg:top-3 lg:h-[calc(100%-1rem)] pointer-events-none select-none overflow-hidden"
        aria-hidden="true"
      >
        {/* LIGHT THEME SLIDES */}
        <div className="absolute inset-0 block dark:hidden">
          {SLIDES.light.map((slide, idx) => (
            <div
              key={`light-${slide.id}`}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                activeSlide === idx
                  ? 'opacity-100 z-10'
                  : 'opacity-0 pointer-events-none z-0'
              }`}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={idx === 0}
                loading={idx === 0 ? undefined : 'eager'}
                className="object-cover object-[85%_20%] sm:object-[84%_center] lg:object-[right_15%]"
                sizes="100vw"
              />
            </div>
          ))}

          {/* Gentle left fade (leaves the right image clearly visible while keeping overlapping text crisp) */}
          <div className="absolute inset-0 z-20 bg-gradient-to-r from-white/90 via-white/55 to-transparent w-full lg:w-3/5" />
          
          {/* Top & Bottom Edge Blending (Fades cleanly to solid background at the CTA buttons) */}
          <div className="absolute top-0 inset-x-0 h-8 sm:h-12 lg:h-8 z-20 bg-gradient-to-b from-white to-transparent" />
          <div className="absolute bottom-0 inset-x-0 h-20 z-20 bg-gradient-to-t from-white via-white/60 lg:via-transparent to-transparent" />
        </div>

        {/* DARK THEME SLIDES */}
        <div className="absolute inset-0 hidden dark:block">
          {SLIDES.dark.map((slide, idx) => (
            <div
              key={`dark-${slide.id}`}
              className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                activeSlide === idx
                  ? 'opacity-100 z-10'
                  : 'opacity-0 pointer-events-none z-0'
              }`}
            >
              <Image
                src={slide.src}
                alt={slide.alt}
                fill
                priority={idx === 0}
                loading={idx === 0 ? undefined : 'eager'}
                className="object-cover object-[85%_20%] sm:object-[84%_center] lg:object-[right_15%]"
                sizes="100vw"
              />
            </div>
          ))}

          {/* Gentle left fade (leaves the right image clearly visible while keeping overlapping text crisp) */}
          <div className="absolute inset-0 z-20 bg-gradient-to-r from-[#070B16]/85 via-[#070B16]/40 to-transparent w-full lg:w-3/5" />
          
          {/* Top & Bottom Edge Blending (Fades cleanly to solid background at the CTA buttons) */}
          <div className="absolute top-0 inset-x-0 h-8 sm:h-12 lg:h-8 z-20 bg-gradient-to-b from-[#070B16] to-transparent" />
          <div className="absolute bottom-0 inset-x-0 h-14 sm:h-20 z-20 bg-gradient-to-t from-[#070B16] to-transparent" />
        </div>
      </div>

      {/* =========================================================================
          FOREGROUND CONTENT & HERO TEXT
          ========================================================================= */}
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full z-30">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">
          
          {/* -------------------------------------------------------------
              CONTENT COLUMN
              ------------------------------------------------------------- */}
          <div className="lg:col-span-7 xl:col-span-6 max-w-2xl">
            
            {/* Title: Larger on mobile and extending into the middle to lightly overlap the background image */}
            <div className="min-h-[165px] xs:min-h-[175px] sm:min-h-[195px] lg:min-h-0 flex items-center lg:block mb-3 sm:mb-4">
              <h1 className="max-w-[78%] xs:max-w-[80%] sm:max-w-[82%] lg:max-w-none text-[1.9rem] xs:text-[2.05rem] sm:text-4xl md:text-4xl lg:text-[2.65rem] xl:text-[3.25rem] font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
                Boost Your Restaurant Sales With Instant{' '}
                <span className="bg-gradient-to-r from-cyan-600 to-teal-500 dark:from-cyan-400 dark:to-teal-300 bg-clip-text text-transparent">
                  Digital Menus
                </span>{' '}
                & Websites
              </h1>
            </div>

            {/* Subheadline */}
            <p className="text-xs sm:text-sm lg:text-base text-slate-800 sm:text-slate-600 dark:text-slate-200 sm:dark:text-slate-300 font-normal leading-relaxed mb-4 sm:mb-5 max-w-xl pt-1 sm:pt-0">
              {subheadline}
            </p>

            {/* Action Triggers: Responsive 2-button row */}
            <div className="flex flex-row items-stretch sm:items-center gap-2 sm:gap-3 mb-4 sm:mb-5 w-full sm:w-auto">
              <Button
                size="md"
                variant="primary"
                href="#showroom"
                onClick={(e) => handleSmoothScroll(e, '#showroom')}
                icon={ArrowRight}
                iconPosition="right"
                className="flex-1 sm:flex-initial text-xs sm:text-sm md:text-base font-bold px-3 sm:px-5 py-2.5 sm:py-3 cursor-pointer min-h-[42px] justify-center shadow-sm hover:shadow-cyan-500/20 transition-all text-center"
              >
                <span className="hidden sm:inline">{hero?.primaryCta || 'View Restaurant Samples'}</span>
                <span className="sm:hidden">View Samples</span>
              </Button>
              <Button
                size="md"
                variant="outline"
                href="#pricing"
                onClick={(e) => handleSmoothScroll(e, '#pricing')}
                className="flex-1 sm:flex-initial text-xs sm:text-sm md:text-base font-semibold px-3 sm:px-5 py-2.5 sm:py-3 cursor-pointer min-h-[42px] justify-center bg-white/85 dark:bg-slate-900/80 backdrop-blur-md text-center"
              >
                <span className="hidden sm:inline">{hero?.secondaryCta || 'View Pricing Plans'}</span>
                <span className="sm:hidden">View Pricing</span>
              </Button>
            </div>

            {/* Key Metric Indicators: Horizontal 3-Column Row */}
            <div className="grid grid-cols-3 gap-1.5 xs:gap-2 sm:gap-3 pt-3 sm:pt-4 border-t border-slate-200/90 dark:border-slate-800/90 max-w-xl">
              {metrics.map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.label}
                    className="p-1.5 xs:p-2 sm:p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/60 backdrop-blur-sm border border-slate-200/70 dark:border-slate-800/70 shadow-sm space-y-0.5 transition-colors overflow-hidden"
                  >
                    <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] xs:text-[11px] sm:text-xs font-mono font-medium text-cyan-700 dark:text-cyan-400 truncate">
                      <Icon className="w-2.5 h-2.5 xs:w-3 xs:h-3 shrink-0" />
                      <span className="hidden sm:inline truncate">{m.label}</span>
                      <span className="sm:hidden truncate">{m.shortLabel}</span>
                    </div>
                    <div className="text-[11px] xs:text-xs sm:text-sm md:text-base font-bold text-slate-900 dark:text-white tracking-tight truncate">
                      <span className="hidden sm:inline">{m.fullValue}</span>
                      <span className="sm:hidden">{m.shortValue}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* -------------------------------------------------------------
              RIGHT COLUMN: Desktop Tabletop View
              ------------------------------------------------------------- */}
          <div className="hidden lg:block lg:col-span-5 xl:col-span-6 pointer-events-none" />

        </div>
      </div>
    </section>
  );
}
