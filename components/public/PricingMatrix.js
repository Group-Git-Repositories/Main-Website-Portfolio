import React from 'react';
import { Check, Clock, Utensils } from 'lucide-react';
import Button from '../ui/Button';

export default function PricingMatrix({ packages = [], onOpenQuote }) {
  return (
    <section id="pricing" className="py-14 sm:py-20 md:py-28 bg-slate-50 dark:bg-[#070B16] border-t border-slate-200/80 dark:border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-10 sm:mb-16">
          <div className="text-xs font-mono font-semibold tracking-wider text-cyan-600 dark:text-cyan-400 uppercase mb-3 flex items-center gap-2">
            <Utensils className="w-3.5 h-3.5" />
            <span>Restaurant Website Packages</span>
          </div>
          <h2 className="text-2xl xs:text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white mb-3">
            Tailored Website Packages
          </h2>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            Every restaurant website includes mobile optimization, free 1-year hosting setup, and an easy admin page to update your menu anytime. Contact us for a custom quote tailored to your restaurant.
          </p>
        </div>

        {/* Pricing Cards Grid - Stacks vertically on mobile */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className={`relative flex flex-col justify-between p-6 sm:p-8 rounded-2xl transition-all duration-300 ${
                pkg.popular
                  ? 'bg-white dark:bg-[#0E1626] border-2 border-slate-900 dark:border-cyan-400 shadow-xl'
                  : 'bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md'
              }`}
            >
              {pkg.popular && (
                <div className="absolute -top-3 left-6 px-3.5 py-1 rounded-md bg-slate-900 text-white dark:bg-cyan-400 dark:text-slate-950 text-[10px] font-mono font-bold uppercase tracking-wider shadow-md">
                  Most Popular for Ethiopian Restaurants
                </div>
              )}

              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-2">
                  {pkg.name}
                </h3>
                {pkg.price && (
                  <div className="text-2xl sm:text-3xl font-extrabold text-cyan-700 dark:text-cyan-400 tracking-tight mb-3 font-mono">
                    {pkg.price}
                  </div>
                )}
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                  {pkg.idealFor}
                </p>

                <div className="flex items-center gap-2 text-xs sm:text-sm font-mono text-slate-500 dark:text-slate-400 mb-6 pb-6 border-b border-slate-100 dark:border-slate-800">
                  <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span>Ready in ~{pkg.turnaround}</span>
                </div>

                <div className="space-y-3 mb-8">
                  {pkg.features?.map((f, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-sm sm:text-base text-slate-700 dark:text-slate-300">
                      <Check className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5 stroke-[2.5]" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                size="md"
                variant={pkg.popular ? 'primary' : 'outline'}
                onClick={() => onOpenQuote?.()}
                className="w-full text-sm font-bold min-h-[48px]"
              >
                Choose {pkg.name}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
