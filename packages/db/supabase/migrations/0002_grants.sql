-- ============================================================================
-- Migration 0002: Explicit Postgres Table & Function Grants for Supabase Roles
-- Required on Supabase projects where new tables in `public` do not inherit
-- default privileges for `authenticated` / `service_role`.
-- ============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- User-owned tables (row access enforced by RLS policies)
grant select, insert, update, delete on table
  public.debts,
  public.debt_statements,
  public.debt_transactions,
  public.api_tokens,
  public.oauth_codes,
  public.oauth_tokens,
  public.mcp_audit_logs
to authenticated, service_role;

-- OAuth clients: read-only for authenticated users (consent/settings), full access for service_role
grant select on table public.oauth_clients to authenticated;
grant all on table public.oauth_clients to service_role;

-- Atomic RPC functions
grant execute on function public.record_debt_transaction(
  uuid, uuid, text, numeric, numeric, date, uuid, text, text, text
) to authenticated, service_role;

grant execute on function public.convert_balance_to_installment(
  uuid, uuid, text, numeric, integer, numeric, numeric, date, integer, boolean, text, text
) to authenticated, service_role;

grant execute on function public.delete_debt_transaction_and_recalculate(
  uuid, uuid
) to authenticated, service_role;
