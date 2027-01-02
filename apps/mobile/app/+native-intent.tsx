export function redirectSystemPath({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}) {
  try {
    if (!path) return '/';
    // Route Android Share Intent deep links directly to Receipts Inbox
    if (path.includes('dataUrl=') || path.includes('owenshqShareKey')) {
      return '/(tabs)/receipts';
    }
    // Prevent Expo Router "Unmatched Route" after Supabase Google OAuth callback
    if (path.includes('auth/callback')) {
      return '/';
    }
    return path;
  } catch {
    return initial ? '/' : '/(tabs)';
  }
}
