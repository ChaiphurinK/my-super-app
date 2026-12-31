import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isOwnerEmailAllowed } from '@/lib/auth/allowlist';

const PUBLIC_PREFIXES = [
  '/login',
  '/auth/callback',
  '/.well-known',
  '/api/mcp',
  '/api/oauth',
  '/manifest.webmanifest',
  '/_next',
  '/favicon.ico',
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public routes and API routes handle their own auth:
  // - /api/mcp & /api/oauth use OAuth 2.1 / PAT Bearer tokens
  // - /api/debts/* & /api/settings/* enforce requireAuthenticatedOwner() directly
  // Skipping middleware getUser() on /api/* eliminates a duplicate Supabase Auth network hop per API call.
  if (isPublicPath(pathname) || pathname.startsWith('/api/')) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // If Supabase env is not yet configured, redirect to /login with setup notice
  if (!supabaseUrl || !supabaseAnonKey) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Supabase environment variables are not configured.' },
        { status: 503 },
      );
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('error', 'setup_required');
    return NextResponse.redirect(loginUrl);
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const loginUrl = new URL('/login', request.url);
    const fullTarget = `${pathname}${request.nextUrl.search}`;
    if (fullTarget && fullTarget !== '/') {
      loginUrl.searchParams.set('next', fullTarget);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (!isOwnerEmailAllowed(user.email)) {
    await supabase.auth.signOut();
    if (pathname.startsWith('/api/')) {
      return NextResponse.json(
        { error: 'Forbidden: email not in OWNER_EMAILS allowlist' },
        { status: 403 },
      );
    }
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('error', 'not_allowed');
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};
