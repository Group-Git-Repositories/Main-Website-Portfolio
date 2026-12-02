import React from 'react';
import {
  ClipboardList,
  PenTool,
  Code2,
  CheckCircle2,
  Rocket,
  RefreshCw,
} from 'lucide-react';

const STEPS = [
  {
    step: 'STEP 01',
    title: 'Plan',
    description:
      'Send your menu items, photos, and restaurant details on Telegram or WhatsApp.',
    icon: ClipboardList,
  },
  {
    step: 'STEP 02',
    title: 'Design',
    description:
      'We craft your mobile-first layout, fasting (የጾም) tabs, and table QR menu flow.',
    icon: PenTool,
  },
  {
    step: 'STEP 03',
    title: 'Build',
    description:
      'We build your fast-loading website and simple phone admin page in clean increments.',
    icon: Code2,
  },
  {
    step: 'STEP 04',
    title: 'Test',
    description:
      'Preview the live demo on your phone—test speed, dishes, reservations, and order links.',
    icon: CheckCircle2,
  },
  {
    step: 'STEP 05',
    title: 'Launch',
    description:
      'Go live with your domain, print-ready table QR codes, and full admin control.',
    icon: Rocket,
  },
];

export default function DeliveryProcess() {
  return (
    <section
      id="process"
      className="py-14 sm:py-20 md:py-28 bg-slate-50/80 dark:bg-[#070B16] border-t border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mb-10 sm:mb-16">
          <div className="text-xs font-mono font-semibold tracking-wider text-cyan-600 dark:text-cyan-400 uppercase mb-3">
            How It Works
          </div>
          <h2 className="text-2xl xs:text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-3">
            From Menu to Launch in 5 Steps
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Idea in, live restaurant website out—a simple, transparent delivery cycle built for busy restaurant owners.
          </p>
        </div>

        {/* Desktop 5-Step Connected Flow */}
        <div className="hidden lg:block">
          <div className="relative">
            {/* Horizontal connecting line behind step circles */}
            <div
              aria-hidden="true"
              className="absolute top-7 left-[10%] right-[10%] h-0.5 bg-cyan-200 dark:bg-cyan-500/30"
            />

            <div className="grid grid-cols-5 gap-5 relative">
              {STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.step} className="flex flex-col items-center">
                    {/* Circular Icon Node */}
                    <div className="relative z-10 w-14 h-14 rounded-full bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 flex items-center justify-center shadow-lg shadow-cyan-600/20 dark:shadow-cyan-500/20 ring-4 ring-slate-50 dark:ring-[#070B16] mb-6">
                      <Icon className="w-6 h-6 stroke-[2]" />
                    </div>

                    {/* Step Card */}
                    <div className="w-full flex-1 bg-white dark:bg-[#0E1626] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md hover:border-cyan-500/40 dark:hover:border-cyan-500/40 transition-all duration-300">
                      <div className="text-[11px] font-mono font-bold tracking-wider text-cyan-600 dark:text-cyan-400 uppercase mb-1.5">
                        {item.step}
                      </div>
                      <h3 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Continuous Loop Connector (Desktop) */}
          <div className="relative mt-6 pt-2 flex justify-center">
            <div
              aria-hidden="true"
              className="absolute -top-6 left-[10%] right-[10%] h-10 border-b-2 border-l-2 border-r-2 border-dashed border-cyan-300 dark:border-cyan-500/30 rounded-b-2xl pointer-events-none"
            />
            <div className="relative z-10 inline-flex items-center gap-2.5 px-4 py-2 rounded-full bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 shadow-sm text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span className="w-6 h-6 rounded-full bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0">
                <RefreshCw className="w-3.5 h-3.5" />
              </span>
              <span>Ongoing updates—edit dishes, photos &amp; specials anytime from your phone</span>
            </div>
          </div>
        </div>

        {/* Mobile & Tablet Vertical Timeline Flow */}
        <div className="lg:hidden space-y-4">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            const isLast = idx === STEPS.length - 1;
            return (
              <div key={item.step} className="relative flex items-stretch gap-3.5 sm:gap-4">
                {/* Left Timeline Column */}
                <div className="flex flex-col items-center shrink-0">
                  <div className="relative z-10 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 flex items-center justify-center shadow-md shadow-cyan-600/20 ring-4 ring-slate-50 dark:ring-[#070B16]">
                    <Icon className="w-5 h-5 stroke-[2]" />
                  </div>
                  {!isLast && (
                    <div
                      aria-hidden="true"
                      className="w-0.5 flex-1 bg-cyan-200 dark:bg-cyan-500/30 my-1.5"
                    />
                  )}
                </div>

                {/* Right Step Card */}
                <div className="flex-1 bg-white dark:bg-[#0E1626] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm">
                  <div className="text-[11px] font-mono font-bold tracking-wider text-cyan-600 dark:text-cyan-400 uppercase mb-1">
                    {item.step}
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}

          {/* Bottom Continuous Loop Pill (Mobile) */}
          <div className="pt-2 flex justify-center">
            <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white dark:bg-[#0E1626] border border-dashed border-cyan-400/70 dark:border-cyan-500/40 shadow-sm text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 text-left">
              <span className="w-7 h-7 rounded-full bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 flex items-center justify-center shrink-0">
                <RefreshCw className="w-3.5 h-3.5" />
              </span>
              <span>Update your menu, photos &amp; specials anytime from your phone</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
