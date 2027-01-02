import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies, headers } from 'next/headers';
import { isOwnerEmailAllowed } from '@/lib/auth/allowlist';

function getSupabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in environment.',
    );
  }
  return { url, anonKey };
}

export async function createServerSupabaseClient() {
  const { url, anonKey } = getSupabasePublicEnv();

  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Component renders cannot set cookies; middleware handles session refresh.
        }
      },
    },
  });
}

function createBearerSupabaseClient(accessToken: string) {
  const { url, anonKey } = getSupabasePublicEnv();
  return createClient(url, anonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function requireAuthenticatedOwner() {
  const headerStore = await headers();
  const authHeader = headerStore.get('authorization') ?? '';
  const bearerToken = authHeader.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();

  if (bearerToken) {
    const supabase = createBearerSupabaseClient(bearerToken);
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(bearerToken);

    if (error || !user) {
      return { ok: false as const, status: 401, error: 'Unauthorized: invalid bearer token' };
    }

    if (!isOwnerEmailAllowed(user.email)) {
      return {
        ok: false as const,
        status: 403,
        error: 'Access denied: account is not in OWNER_EMAILS allowlist.',
      };
    }

    return { ok: true as const, user, supabase };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { ok: false as const, status: 401, error: 'Unauthorized' };
  }

  if (!isOwnerEmailAllowed(user.email)) {
    return {
      ok: false as const,
      status: 403,
      error: 'Access denied: account is not in OWNER_EMAILS allowlist.',
    };
  }

  return { ok: true as const, user, supabase };
}
