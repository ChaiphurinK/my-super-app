export function getOwnerAllowlist(): string[] {
  const raw = process.env.OWNER_EMAILS ?? '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Checks whether an email address is allowed to access this personal Super App.
 * If OWNER_EMAILS is unset in local development, fails closed unless explicitly configured.
 */
export function isOwnerEmailAllowed(email: string | null | undefined): boolean {
  if (!email) return false;
  const allowlist = getOwnerAllowlist();
  if (allowlist.length === 0) {
    return false;
  }
  return allowlist.includes(email.trim().toLowerCase());
}
