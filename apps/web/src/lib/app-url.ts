import type { NextRequest } from 'next/server';

export function resolveAppUrl(request?: NextRequest | Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  if (request) {
    const url = new URL(request.url);
    const forwardedProto = request.headers.get('x-forwarded-proto');
    const forwardedHost = request.headers.get('x-forwarded-host');
    if (forwardedHost) {
      return `${forwardedProto || 'https'}://${forwardedHost}`.replace(/\/+$/, '');
    }
    return url.origin.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}
