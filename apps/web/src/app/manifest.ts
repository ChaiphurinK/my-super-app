import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Owen's HQ — One-stop Super App",
    short_name: "Owen's HQ",
    description: 'One-stop personal Super App with banking-grade Debt Tracker and Gemini MCP.',
    start_url: '/debts',
    display: 'standalone',
    background_color: '#F9F9FC',
    theme_color: '#00324B',
    orientation: 'portrait-primary',
  };
}
