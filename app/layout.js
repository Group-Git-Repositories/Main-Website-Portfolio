import './globals.css';

const SITE_URL = 'https://main-website-portfolio-sandy.vercel.app';
const SITE_TITLE = 'ROHA Dev | Restaurant Websites, Digital QR Menus & Software Development';
const SITE_DESCRIPTION =
  'ROHA Dev builds ultra-fast restaurant websites, contactless digital QR menus, and modern web & software solutions in Addis Ababa, Ethiopia. Instant mobile loading and transparent pricing in Birr.';

export const metadata = {
  title: {
    default: SITE_TITLE,
    template: '%s | ROHA Dev',
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'ROHA Dev',
    'restaurant websites Addis Ababa',
    'digital QR menu Ethiopia',
    'QR table menu',
    'restaurant web design Ethiopia',
    'web development Addis Ababa',
    'software development Ethiopia',
    'fast static websites',
  ],
  metadataBase: new URL(SITE_URL),
  alternates: {
    canonical: '/',
  },
  icons: {
    icon: [
      { url: '/icon.png', sizes: '192x192', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    shortcut: '/icon.png',
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: 'ROHA Dev',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'ROHA Dev — Fast Restaurant Websites, Digital QR Menus & Software Development in Addis Ababa, Ethiopia',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: '5G-fZrtOT62vlITLCTHR1V3As5u5-781hfAU-VAWq2E',
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'ROHA Dev',
      alternateName: ['ROHA Dev Addis Ababa', 'ROHA Dev Restaurant & Web Software'],
      url: SITE_URL,
      description: SITE_DESCRIPTION,
      inLanguage: 'en-US',
    },
    {
      '@type': 'ProfessionalService',
      '@id': `${SITE_URL}/#organization`,
      name: 'ROHA Dev',
      url: SITE_URL,
      logo: `${SITE_URL}/icon.png`,
      image: `${SITE_URL}/og-image.png`,
      description: SITE_DESCRIPTION,
      email: 'rohadev0@gmail.com',
      telephone: '+251 980717219',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Addis Ababa',
        addressCountry: 'ET',
      },
      areaServed: [
        { '@type': 'City', name: 'Addis Ababa' },
        { '@type': 'Country', name: 'Ethiopia' },
      ],
      sameAs: [
        'https://github.com/Group-Git-Repositories/Main-Website-Portfolio',
        'https://www.linkedin.com/in/roha-dev',
        'https://t.me/ROHAD_59',
      ],
    },
  ],
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#070B16' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="bg-white dark:bg-[#070B16] text-slate-900 dark:text-slate-100 min-h-screen selection:bg-slate-700 selection:text-white antialiased">
        {children}
      </body>
    </html>
  );
}
