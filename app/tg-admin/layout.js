import Script from 'next/script';

export const metadata = {
  title: 'ROHA Dev — Admin Mini App',
  description: 'Internal pricing calculator, live price editor, and client inquiries.',
};

export default function TelegramAdminMiniAppLayout({ children }) {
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
