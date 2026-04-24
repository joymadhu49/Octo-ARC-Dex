import React from 'react';

export const OctoArcLogo = ({ size = 26 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 26 26" fill="none">
    <circle cx="13" cy="13" r="12" stroke="currentColor" strokeWidth="1.5" />
    <path d="M 4 13 A 9 9 0 0 1 22 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M 7 13 A 6 6 0 0 1 19 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    <circle cx="13" cy="13" r="2" fill="currentColor" />
  </svg>
);

export const USDCLogo = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <circle cx="16" cy="16" r="16" fill="#2775CA" />
    <path d="M20.7 18.3c0-2.5-1.5-3.3-4.4-3.7-2.1-.3-2.5-.9-2.5-1.9s.7-1.6 2.1-1.6c1.3 0 2 .4 2.3 1.5.1.3.3.4.6.4h1.1c.3 0 .6-.3.6-.6v-.1c-.3-1.5-1.5-2.7-3.1-2.8v-1.6c0-.3-.2-.5-.5-.6h-1c-.3 0-.5.2-.6.5v1.7c-2.1.3-3.5 1.7-3.5 3.5 0 2.4 1.4 3.3 4.3 3.7 2 .3 2.6.7 2.6 2s-1.1 2-2.4 2c-1.9 0-2.6-.8-2.8-1.9-.1-.3-.3-.5-.5-.5h-1.2c-.3 0-.6.3-.6.6v.1c.3 1.7 1.4 3 3.7 3.3v1.7c0 .3.2.6.5.6h1c.3 0 .5-.2.6-.5v-1.7c2.2-.3 3.7-1.8 3.7-3.8z" fill="#fff" />
    <path d="M13 24c-4.1-1.5-6.3-6.1-4.8-10.3.8-2.2 2.5-3.9 4.8-4.8.3-.1.5-.4.5-.8v-1c0-.3-.1-.5-.4-.6h-.2c-5 1.6-7.7 6.9-6.1 11.9 1 3 3.3 5.3 6.1 6.3.3.1.6 0 .7-.3.1-.1.1-.2.1-.4V24c-.1-.3-.4-.6-.7-.7zm6.4-17.5c-.3-.1-.6 0-.7.3-.1.1-.1.2-.1.4v1c0 .4.2.7.5.9 4.1 1.5 6.3 6.1 4.8 10.3-.8 2.2-2.5 3.9-4.8 4.8-.3.1-.5.4-.5.7v1c0 .3.1.5.4.6h.2c5-1.6 7.7-6.9 6.1-11.9-1-3.1-3.4-5.4-6.2-6.4z" fill="#fff" />
  </svg>
);

export const EURCLogo = ({ size = 22 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" xmlns="http://www.w3.org/2000/svg">
    <circle cx="16" cy="16" r="16" fill="#0F66F6" />
    <path d="M17.6 22.3c-2.8 0-5-1.7-5.8-4.3h-1.7c-.3 0-.5-.2-.5-.5v-1c0-.3.2-.5.5-.5h1.3c0-.3-.1-.6-.1-1s0-.7.1-1h-1.3c-.3 0-.5-.2-.5-.5v-1c0-.3.2-.5.5-.5h1.7c.8-2.6 3-4.3 5.8-4.3 1.9 0 3.5.7 4.7 2 .2.2.2.5 0 .7l-.8.8c-.2.2-.5.2-.7 0-.8-.8-1.9-1.3-3.2-1.3-1.8 0-3.2 1-3.9 2.5h4.4c.3 0 .5.2.5.5v1c0 .3-.2.5-.5.5h-4.9c-.1.3-.1.6-.1 1s0 .7.1 1h4.9c.3 0 .5.2.5.5v1c0 .3-.2.5-.5.5h-4.4c.7 1.5 2.1 2.5 3.9 2.5 1.3 0 2.4-.5 3.2-1.3.2-.2.5-.2.7 0l.8.8c.2.2.2.5 0 .7-1.2 1.3-2.8 2-4.7 2z" fill="#fff" />
  </svg>
);

export const TokenMark = ({ token, size = 22 }: { token: 'USDC' | 'EURC'; size?: number }) =>
  token === 'USDC' ? <USDCLogo size={size} /> : <EURCLogo size={size} />;

export const WalletAvatar = ({ seed, size = 22 }: { seed: number; size?: number }) => {
  const hues = [12, 200, 35, 280, 160, 340, 80, 50];
  const h1 = hues[seed % hues.length];
  const h2 = hues[(seed + 3) % hues.length];
  return (
    <div
      className="wallet-avatar"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${h1} 55% 55%), hsl(${h2} 55% 40%))` }}
    />
  );
};

export const Sparkline = ({ points, color = 'var(--ink)', height = 40 }: { points: number[]; color?: string; height?: number }) => {
  const w = 160;
  const h = height;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const step = w / Math.max(points.length - 1, 1);
  const path = points
    .map((p, i) => {
      const x = i * step;
      const y = h - ((p - min) / range) * (h - 4) - 2;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <path d={path} stroke={color} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

export const fmt = (n: number | string | null | undefined, dec = 2): string => {
  if (n === '' || n === null || n === undefined || (typeof n === 'number' && isNaN(n))) return '0.00';
  return Number(n).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
};

export const shortAddr = (addr?: string) => (addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : '');

/** Deterministic hash of an address string to a small positive integer seed. */
export const seedFromAddr = (addr: string): number => {
  let h = 0;
  for (let i = 0; i < addr.length; i++) h = (h * 31 + addr.charCodeAt(i)) >>> 0;
  return h;
};
