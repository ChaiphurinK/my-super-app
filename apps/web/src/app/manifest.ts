import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Owen's HQ · Personal Sanctuary",
    short_name: "Owen's HQ",
    description:
      'A calm, atmospheric personal Super App for cash flow, receipt automation, debt clarity, and daily life.',
    start_url: '/',
    display: 'standalone',
    background_color: '#070C17',
    theme_color: '#070C17',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
