import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Owen's HQ — One-stop Super App",
    short_name: "Owen's HQ",
    description: 'One-stop personal Super App with banking-grade Debt Tracker and Gemini MCP.',
    start_url: '/debts',
    display: 'standalone',
    background_color: '#F9F9FC',
    theme_color: '#030E2F',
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
