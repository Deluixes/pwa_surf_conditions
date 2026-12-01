import type { Metadata, Viewport } from 'next';
import './globals.css';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';

export const metadata: Metadata = {
  title: 'Surf Capbreton',
  description: 'Prévisions surf et conditions de vagues à Capbreton',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Surf Capbreton',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Pas de maximumScale ni userScalable: false : le zoom doit rester possible (accessibilité)
  themeColor: '#0c4a6e',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <head>
        <link rel="apple-touch-icon" href="/icons/icon-192.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen bg-gradient-to-b from-surf-900 to-slate-900 safe-top safe-bottom">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}