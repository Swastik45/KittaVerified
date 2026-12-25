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

export const metadata: Metadata = {
  title: 'KittaVerified — Verified Land Parcels, Nepal',
  description: 'Verified land parcel listings in Nepal. Lalpurja, citizenship, naksha, and tax documents checked by a named admin before listing.',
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
