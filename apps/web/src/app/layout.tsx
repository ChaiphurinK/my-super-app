import type { Metadata, Viewport } from 'next';
import { Instrument_Sans, Mulish, Spline_Sans_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/providers/theme-provider';
import './globals.css';

const mulish = Mulish({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-mulish',
  display: 'swap',
});

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-instrument-sans',
  display: 'swap',
});

const splineMono = Spline_Sans_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-spline-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BaanFlow — Personal Super App',
  description:
    'Modular everyday personal Super App starting with a banking-grade Debt Tracker and Gemini MCP integration.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'BaanFlow',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F9F9FC' },
    { media: '(prefers-color-scheme: dark)', color: '#111416' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${mulish.variable} ${instrumentSans.variable} ${splineMono.variable}`}
    >
      <body className="min-h-screen antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent-soft-fg)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
