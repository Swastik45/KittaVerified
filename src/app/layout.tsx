import './globals.css';
import type { Metadata } from 'next';
import { ThemeProvider } from '@/components/ThemeProvider';
import PersistentWorld from '@/components/layout/PersistentWorld';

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
    <html lang="en" data-theme="dark" className="dark">
      <body className="antialiased">
        <ThemeProvider>
          <PersistentWorld />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
