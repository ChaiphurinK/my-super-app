'use client';

const STARS = [
  { left: '8%', top: '11%', size: 2, delay: '0s' },
  { left: '19%', top: '22%', size: 1.5, delay: '1.2s' },
  { left: '31%', top: '8%', size: 2, delay: '2.4s' },
  { left: '44%', top: '17%', size: 1.5, delay: '0.7s' },
  { left: '58%', top: '9%', size: 2.5, delay: '1.9s' },
  { left: '72%', top: '15%', size: 1.5, delay: '3.1s' },
  { left: '84%', top: '7%', size: 2, delay: '0.4s' },
  { left: '92%', top: '24%', size: 1.5, delay: '2.7s' },
  { left: '14%', top: '39%', size: 1.5, delay: '1.6s' },
  { left: '66%', top: '32%', size: 2, delay: '2.1s' },
  { left: '88%', top: '44%', size: 1.5, delay: '0.9s' },
  { left: '26%', top: '48%', size: 1.5, delay: '3.4s' },
] as const;

export function AtmosphericBackdrop({
  variant = 'sanctuary',
}: {
  variant?: 'sanctuary' | 'immersive';
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        background:
          'linear-gradient(155deg, var(--sky-start) 0%, var(--sky-mid) 52%, var(--sky-end) 100%)',
      }}
    >
      {/* Primary Zenith Aurora Luminescence */}
      <div
        className="animate-aurora-a absolute -top-44 -left-32 h-[540px] w-[540px] rounded-full blur-[110px]"
        style={{ background: 'radial-gradient(circle, var(--aurora-primary) 0%, transparent 70%)' }}
      />

      {/* Secondary Horizon Mist Luminescence */}
      <div
        className="animate-aurora-b absolute top-1/4 -right-40 h-[500px] w-[500px] rounded-full blur-[120px]"
        style={{
          background:
            variant === 'immersive'
              ? 'radial-gradient(circle, var(--aurora-warm) 0%, transparent 70%)'
              : 'radial-gradient(circle, var(--aurora-secondary) 0%, transparent 70%)',
        }}
      />

      {/* Subtle Lower Horizon Glow */}
      <div
        className="absolute -bottom-52 left-1/3 h-[420px] w-[480px] rounded-full blur-[130px] opacity-65"
        style={{ background: 'radial-gradient(circle, var(--aurora-primary) 0%, transparent 72%)' }}
      />

      {/* Pinpoint Midnight Starlight (visible in dark mode) */}
      <div className="hidden dark:block absolute inset-0">
        {STARS.map((st, idx) => (
          <span
            key={idx}
            className="animate-star-twinkle absolute rounded-full bg-white"
            style={{
              left: st.left,
              top: st.top,
              width: st.size,
              height: st.size,
              animationDelay: st.delay,
            }}
          />
        ))}
      </div>
    </div>
  );
}
