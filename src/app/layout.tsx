import './globals.css';
import type { Metadata } from 'next';
import { Poppins, JetBrains_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/ThemeProvider';
import PersistentWorld from '@/components/layout/PersistentWorld';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  display: 'swap',
  variable: '--font-poppins',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  display: 'swap',
  variable: '--font-jetbrains-mono',
});

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://kitta-verified.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'KittaVerified — Verified Land Parcels, Nepal',
    template: '%s — KittaVerified',
  },
  description:
    'Verified land parcel listings in Nepal. Lalpurja, citizenship, naksha, and tax documents checked by a named admin before listing.',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'KittaVerified',
    url: SITE_URL,
    title: 'KittaVerified — Verified Land Parcels, Nepal',
    description:
      'Papers checked before land goes live. Lalpurja, citizenship, cadastral naksha, and tax receipt verified before buyers see the listing.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KittaVerified — Verified Land Parcels, Nepal',
    description:
      'Verified land parcel listings in Nepal with pre-transfer document review and SHA-256 duplicate protection.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`dark ${poppins.variable} ${jetbrainsMono.variable}`}
    >
      <body className="antialiased">
        <ThemeProvider>
          <PersistentWorld />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
