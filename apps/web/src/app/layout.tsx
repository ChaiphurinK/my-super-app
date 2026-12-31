import type { Metadata, Viewport } from 'next';
import { ThemeProvider } from '@/components/providers/theme-provider';
import './globals.css';

export const metadata: Metadata = {
  title: "Owen's HQ — One-stop Super App",
  description:
    'Modular one-stop Super App starting with a banking-grade Debt Tracker and Gemini MCP integration.',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: "Owen's HQ",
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
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&family=Mulish:wght@600;700&family=Spline+Sans+Mono:wght@400;500&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased selection:bg-[var(--accent-soft)] selection:text-[var(--accent-soft-fg)]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
