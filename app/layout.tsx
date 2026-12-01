import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import ServiceWorkerRegister from '@/components/ServiceWorkerRegister';

// Inter auto-hébergée (aucun appel à Google à l'exécution)
const inter = localFont({
  src: './fonts/InterVariable.woff2',
  variable: '--font-inter',
  display: 'swap',
  weight: '100 900',
});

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
  themeColor: '#0b2540',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" className={inter.variable}>
      <head>
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
      </head>
      <body className="min-h-screen font-sans antialiased safe-top safe-bottom">
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
