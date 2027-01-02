import { NextResponse, type NextRequest } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isOwnerEmailAllowed } from '@/lib/auth/allowlist';
import { resolveAppUrl } from '@/lib/app-url';

function resolveRedirectOrigin(request: NextRequest): string {
  const forwardedHost = request.headers.get('x-forwarded-host');
  const host = forwardedHost || request.headers.get('host');
  if (host && !host.startsWith('0.0.0.0')) {
    const proto =
      request.headers.get('x-forwarded-proto') ||
      (host.startsWith('localhost') || host.startsWith('127.0.0.1') || host.startsWith('192.168.')
        ? 'http'
        : 'https');
    return `${proto}://${host}`;
  }
  return resolveAppUrl(request);
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const origin = resolveRedirectOrigin(request);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/debts';
  const safeNext = next.startsWith('/') ? next : '/debts';

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      if (!isOwnerEmailAllowed(data.user.email)) {
        await supabase.auth.signOut();
        return NextResponse.redirect(`${origin}/login?error=not_allowed`);
      }
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
