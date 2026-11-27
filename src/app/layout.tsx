import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Mudra — Giving hands a voice',
  description:
    'Mobile-first, voice-first real-time two-way bridge between deaf Indian Sign Language (ISL) users and hearing people.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#3730A3',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased selection:bg-indigo-200 selection:text-indigo-950">
        {children}
      </body>
    </html>
  );
}
