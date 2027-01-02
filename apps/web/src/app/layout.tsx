import type { Metadata, Viewport } from 'next';
import { ThemeProvider } from '@/components/providers/theme-provider';
import './globals.css';

export const metadata: Metadata = {
  title: "Owen's HQ · Personal Sanctuary",
  description:
    'A calm, atmospheric personal Super App for cash flow, receipt automation, debt clarity, and daily life.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: "Owen's HQ",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#EEF3F8' },
    { media: '(prefers-color-scheme: dark)', color: '#070C17' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent-soft-fg)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
