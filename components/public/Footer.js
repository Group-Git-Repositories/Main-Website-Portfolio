import React from 'react';
import { Github, Mail, Phone, MapPin, Linkedin } from 'lucide-react';
import { ensureAbsoluteUrl } from '../../lib/utils';

export default function Footer({ company }) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-900 dark:bg-[#070B16] text-slate-400 text-xs pb-24 sm:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 sm:gap-10 mb-10 sm:mb-12">
          {/* Brand Info */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
                <img
                  src="/IMG_1561newwwwwwww.png"
                  alt={company?.name || 'ROHA Dev'}
                  className="w-full h-full object-contain p-1 block dark:hidden"
                />
                <img
                  src="/IMG_1564jfurur.png"
                  alt={company?.name || 'ROHA Dev'}
                  className="w-full h-full object-contain p-1 hidden dark:block"
                />
              </div>
              <span className="text-base sm:text-lg font-bold text-white tracking-wide">
                {company?.name || 'ROHA Dev'}
              </span>
            </div>

            <p className="text-slate-400 max-w-sm leading-relaxed text-sm sm:text-base">
              Fast, responsive restaurant websites and contactless digital QR menus that load instantly on all smartphones across Addis Ababa and Ethiopia.
            </p>

            <div className="space-y-2 pt-2 text-slate-400 font-mono text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>{company?.location || 'Addis Ababa, Ethiopia'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-cyan-400 shrink-0" />
                <a href={`mailto:${company?.email || 'rohadev0@gmail.com'}`} className="hover:underline">
                  {company?.email || 'rohadev0@gmail.com'}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-cyan-400 shrink-0" />
                <a href={`tel:${company?.phone || '+251980717219'}`} className="hover:underline">
                  {company?.phone || '+251 980717219'}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <svg
                  className="w-4 h-4 text-[#229ED9] shrink-0"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
                <a
                  href="https://t.me/RohaDev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-cyan-400 hover:underline transition-colors"
                >
                  @RohaDev
                </a>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="space-y-3">
            <div className="text-xs font-mono uppercase font-semibold text-white tracking-wider">
              Quick Links
            </div>
            <ul className="space-y-2.5">
              <li>
                <a href="#about" className="hover:text-cyan-400 transition-colors py-1 inline-block text-sm">
                  Our Purpose & Commitment
                </a>
              </li>
              <li>
                <a href="#showroom" className="hover:text-cyan-400 transition-colors py-1 inline-block text-sm">
                  Sample Websites
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-cyan-400 transition-colors py-1 inline-block text-sm">
                  What We Build
                </a>
              </li>
              <li>
                <a href="#process" className="hover:text-cyan-400 transition-colors py-1 inline-block text-sm">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#pricing" className="hover:text-cyan-400 transition-colors py-1 inline-block text-sm">
                  Website Packages
                </a>
              </li>
              <li>
                <a href="#testimonials" className="hover:text-cyan-400 transition-colors py-1 inline-block text-sm">
                  Client Testimonials
                </a>
              </li>
              <li>
                <a href="#faq" className="hover:text-cyan-400 transition-colors py-1 inline-block text-sm">
                  FAQ
                </a>
              </li>
            </ul>
          </div>

          {/* Social Channels & Info */}
          <div className="space-y-3">
            <div className="text-xs font-mono uppercase font-semibold text-white tracking-wider">
              Connect With Us
            </div>
            <ul className="space-y-2.5">
              <li>
                <a
                  href={ensureAbsoluteUrl(company?.github || 'https://github.com/Group-Git-Repositories/Main-Website-Portfolio')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-cyan-400 transition-colors py-1 text-sm"
                >
                  <Github className="w-4 h-4 shrink-0" />
                  <span>GitHub Repository</span>
                </a>
              </li>
              <li>
                <a
                  href={ensureAbsoluteUrl(company?.linkedin || company?.channels?.linkedin?.url || 'https://www.linkedin.com/in/roha-dev')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-cyan-400 transition-colors py-1 text-sm"
                >
                  <Linkedin className="w-4 h-4 text-[#0A66C2] shrink-0" />
                  <span>LinkedIn</span>
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-slate-500 text-center sm:text-left">
          <div>
            &copy; {currentYear} {company?.legalName || 'ROHA Dev'}. All rights reserved.
          </div>
          <div className="flex items-center gap-3">
            <span>Fast Restaurant Websites • Addis Ababa</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
