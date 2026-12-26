import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';
const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54421').origin;
// Calls to Twig need two of these: the voice agent SDK opens a socket to Sarvam, and starts its microphone code from a blob.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' blob:${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  `connect-src 'self' ${supabase} wss://*.sarvam.ai${dev ? ' ws:' : ''}`,
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'no-referrer' },
      ],
    },
  ],
};
export default config;
