import Script from 'next/script';

export const metadata = {
  title: 'ROHA Dev — Restaurant Packages',
  description: 'Explore fast restaurant website & QR digital menu packages.',
};

export default function TelegramMiniAppLayout({ children }) {
  return (
    <>
      <Script
        src="https://telegram.org/js/telegram-web-app.js"
        strategy="beforeInteractive"
      />
      {children}
    </>
  );
}
