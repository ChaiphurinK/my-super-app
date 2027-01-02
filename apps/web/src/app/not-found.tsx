import Link from 'next/link';
import { Compass } from 'lucide-react';
import { AtmosphericBackdrop } from '@/components/shell/atmospheric-backdrop';

export default function NotFound() {
  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 text-[var(--text-primary)]">
      <AtmosphericBackdrop variant="immersive" />
      <div className="atmosphere-glass-elevated animate-fade-up w-full max-w-[400px] rounded-3xl p-8 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent)]">
          <Compass className="h-6 w-6" />
        </div>
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--accent)] mb-1">
          404
        </div>
        <h1 className="font-heading text-2xl font-semibold text-[var(--text-primary)]">
          Quiet horizon
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
          The page you are looking for does not exist in your sanctuary.
        </p>
        <Link
          href="/"
          className="atmosphere-btn-primary mt-6 inline-flex items-center justify-center rounded-2xl px-5 py-2.5 text-sm font-semibold"
        >
          Return to Sanctuary
        </Link>
      </div>
    </div>
  );
}
