-- ============================================================================
-- Personal Super App — Phase 1 Initial Schema
-- Module 1: Debt Tracker + MCP OAuth 2.1 + Personal Access Tokens + Audit Logs
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Utility trigger for updated_at
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Debts (Credit Cards, Cash Cards, Installments, Personal Debts)
-- ----------------------------------------------------------------------------
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_debt_id uuid references public.debts(id) on delete set null,
  name text not null,
  source text not null,
  debt_type text not null check (debt_type in ('credit_card', 'cash_card', 'installment', 'personal')),
  status text not null default 'active' check (status in ('active', 'paid_off', 'closed', 'archived')),
  currency text not null default 'THB',
  current_balance numeric(14, 2) not null default 0 check (current_balance >= 0),
  credit_limit numeric(14, 2) check (credit_limit is null or credit_limit >= 0),
  original_amount numeric(14, 2) check (original_amount is null or original_amount >= 0),
  apr numeric(6, 3) not null default 0 check (apr >= 0 and apr <= 200),
  min_payment_type text not null default 'percent_or_fixed' check (min_payment_type in ('fixed', 'percent_or_fixed')),
  min_payment_value numeric(14, 2) not null default 5 check (min_payment_value >= 0),
  min_payment_floor numeric(14, 2) not null default 500 check (min_payment_floor >= 0),
  statement_day integer check (statement_day is null or (statement_day between 1 and 31)),
  payment_due_day integer check (payment_due_day is null or (payment_due_day between 1 and 31)),
  total_installments integer check (total_installments is null or total_installments >= 1),
  paid_installments integer check (paid_installments is null or paid_installments >= 0),
  monthly_installment numeric(14, 2) check (monthly_installment is null or monthly_installment >= 0),
  start_date date,
  next_due_date date,
  last_four text check (last_four is null or last_four ~ '^[0-9]{4}$'),
  card_style text not null default 'slate_navy' check (card_style in ('slate_navy', 'cobalt', 'emerald', 'teal', 'obsidian', 'titanium', 'silver', 'gold', 'amber', 'crimson', 'rose', 'plum')),
  card_network text not null default 'none' check (card_network in ('visa', 'mastercard', 'jcb', 'unionpay', 'none')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_debts_user_status on public.debts(user_id, status);
create index if not exists idx_debts_user_parent on public.debts(user_id, parent_debt_id);

drop trigger if exists trg_debts_updated_at on public.debts;
create trigger trg_debts_updated_at
  before update on public.debts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Monthly Statements
-- ----------------------------------------------------------------------------
create table if not exists public.debt_statements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  cycle_start_date date,
  statement_date date not null,
  due_date date not null,
  statement_balance numeric(14, 2) not null check (statement_balance >= 0),
  minimum_due numeric(14, 2) not null default 0 check (minimum_due >= 0),
  amount_paid numeric(14, 2) not null default 0 check (amount_paid >= 0),
  status text not null default 'unpaid' check (status in ('open', 'unpaid', 'partial', 'paid', 'overdue')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_debt_statements_user_debt on public.debt_statements(user_id, debt_id, statement_date desc);
create index if not exists idx_debt_statements_user_due on public.debt_statements(user_id, due_date);

drop trigger if exists trg_debt_statements_updated_at on public.debt_statements;
create trigger trg_debt_statements_updated_at
  before update on public.debt_statements
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Debt Ledger Transactions
-- ----------------------------------------------------------------------------
create table if not exists public.debt_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  debt_id uuid not null references public.debts(id) on delete cascade,
  statement_id uuid references public.debt_statements(id) on delete set null,
  tx_type text not null check (
    tx_type in (
      'charge',
      'cash_advance',
      'interest',
      'fee',
      'payment',
      'refund',
      'adjustment',
      'installment_conversion'
    )
  ),
  amount numeric(14, 2) not null check (amount > 0),
  balance_delta numeric(14, 2) not null,
  tx_date date not null default current_date,
  merchant_or_note text,
  category text,
  source_actor text not null default 'user' check (source_actor in ('user', 'mcp_oauth', 'mcp_pat')),
  created_at timestamptz not null default now()
);

create index if not exists idx_debt_tx_user_debt_date on public.debt_transactions(user_id, debt_id, tx_date desc, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Personal Access Tokens (PATs for Remote MCP CLI / API Clients)
-- ----------------------------------------------------------------------------
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  token_prefix text not null,
  token_hash text not null unique,
  scopes text[] not null default array['mcp:read', 'mcp:write'],
  last_used_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_api_tokens_user on public.api_tokens(user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 5. MCP OAuth 2.1 Tables (Dynamic Client Registration + PKCE + Tokens)
-- ----------------------------------------------------------------------------
create table if not exists public.oauth_clients (
  client_id text primary key,
  client_name text not null,
  redirect_uris text[] not null,
  token_endpoint_auth_method text not null default 'none',
  client_secret_hash text,
  created_at timestamptz not null default now()
);

create table if not exists public.oauth_codes (
  code_hash text primary key,
  client_id text not null references public.oauth_clients(client_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  code_challenge_method text not null default 'S256',
  scopes text[] not null default array['mcp:read', 'mcp:write'],
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  client_id text not null references public.oauth_clients(client_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  access_token_hash text not null unique,
  refresh_token_hash text unique,
  scopes text[] not null default array['mcp:read', 'mcp:write'],
  access_expires_at timestamptz not null,
  refresh_expires_at timestamptz not null,
  last_used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_oauth_tokens_user on public.oauth_tokens(user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 6. MCP Action Audit Logs
-- ----------------------------------------------------------------------------
create table if not exists public.mcp_audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  auth_method text not null check (auth_method in ('oauth', 'pat')),
  client_label text not null,
  tool_name text not null,
  input_args jsonb not null default '{}'::jsonb,
  status text not null check (status in ('success', 'error', 'denied')),
  result_summary jsonb,
  error_message text,
  created_at timestamptz not null default now()
);

create index if not exists idx_mcp_audit_user_created on public.mcp_audit_logs(user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.debts enable row level security;
alter table public.debt_statements enable row level security;
alter table public.debt_transactions enable row level security;
alter table public.api_tokens enable row level security;
alter table public.oauth_clients enable row level security;
alter table public.oauth_codes enable row level security;
alter table public.oauth_tokens enable row level security;
alter table public.mcp_audit_logs enable row level security;

drop policy if exists "debts_owner_all" on public.debts;
create policy "debts_owner_all" on public.debts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "debt_statements_owner_all" on public.debt_statements;
create policy "debt_statements_owner_all" on public.debt_statements
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "debt_transactions_owner_all" on public.debt_transactions;
create policy "debt_transactions_owner_all" on public.debt_transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "api_tokens_owner_all" on public.api_tokens;
create policy "api_tokens_owner_all" on public.api_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "oauth_codes_owner_all" on public.oauth_codes;
create policy "oauth_codes_owner_all" on public.oauth_codes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "oauth_tokens_owner_all" on public.oauth_tokens;
create policy "oauth_tokens_owner_all" on public.oauth_tokens
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "mcp_audit_logs_owner_all" on public.mcp_audit_logs;
create policy "mcp_audit_logs_owner_all" on public.mcp_audit_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- oauth_clients is managed server-side via service role; allow authenticated users to read client names for consent/settings
drop policy if exists "oauth_clients_auth_read" on public.oauth_clients;
create policy "oauth_clients_auth_read" on public.oauth_clients
  for select using (auth.role() = 'authenticated');

-- ----------------------------------------------------------------------------
-- Atomic RPC 1: Record Debt Transaction (updates balance, installments, statement)
-- ----------------------------------------------------------------------------
create or replace function public.record_debt_transaction(
  p_user_id uuid,
  p_debt_id uuid,
  p_tx_type text,
  p_amount numeric,
  p_balance_delta numeric,
  p_tx_date date default current_date,
  p_statement_id uuid default null,
  p_merchant_or_note text default null,
  p_category text default null,
  p_source_actor text default 'user'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_debt public.debts%rowtype;
  v_tx public.debt_transactions%rowtype;
  v_stmt public.debt_statements%rowtype;
  v_new_balance numeric(14, 2);
  v_new_paid_inst integer;
  v_new_status text;
  v_new_stmt_paid numeric(14, 2);
  v_new_stmt_status text;
begin
  select * into v_debt
  from public.debts
  where id = p_debt_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Debt account not found or access denied';
  end if;

  insert into public.debt_transactions (
    user_id,
    debt_id,
    statement_id,
    tx_type,
    amount,
    balance_delta,
    tx_date,
    merchant_or_note,
    category,
    source_actor
  )
  values (
    p_user_id,
    p_debt_id,
    p_statement_id,
    p_tx_type,
    p_amount,
    p_balance_delta,
    coalesce(p_tx_date, current_date),
    p_merchant_or_note,
    p_category,
    p_source_actor
  )
  returning * into v_tx;

  v_new_balance := greatest(0, round(v_debt.current_balance + p_balance_delta, 2));
  v_new_paid_inst := v_debt.paid_installments;
  v_new_status := v_debt.status;

  if p_tx_type = 'payment' and v_debt.debt_type = 'installment' and v_debt.total_installments is not null then
    v_new_paid_inst := least(v_debt.total_installments, coalesce(v_debt.paid_installments, 0) + 1);
    if v_new_balance = 0 or v_new_paid_inst >= v_debt.total_installments then
      v_new_status := 'paid_off';
    end if;
  elsif p_tx_type = 'payment' and v_debt.debt_type = 'personal' and v_new_balance = 0 then
    v_new_status := 'paid_off';
  end if;

  update public.debts
  set
    current_balance = v_new_balance,
    paid_installments = v_new_paid_inst,
    status = v_new_status
  where id = p_debt_id and user_id = p_user_id
  returning * into v_debt;

  if p_statement_id is not null and p_tx_type in ('payment', 'refund') then
    select * into v_stmt
    from public.debt_statements
    where id = p_statement_id and debt_id = p_debt_id and user_id = p_user_id
    for update;

    if found then
      v_new_stmt_paid := round(v_stmt.amount_paid + p_amount, 2);
      if v_new_stmt_paid >= v_stmt.statement_balance then
        v_new_stmt_status := 'paid';
      elsif v_new_stmt_paid > 0 then
        v_new_stmt_status := 'partial';
      else
        v_new_stmt_status := v_stmt.status;
      end if;

      update public.debt_statements
      set
        amount_paid = v_new_stmt_paid,
        status = v_new_stmt_status
      where id = p_statement_id and user_id = p_user_id;
    end if;
  end if;

  return jsonb_build_object(
    'transaction', to_jsonb(v_tx),
    'debt', to_jsonb(v_debt)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic RPC 2: Convert Card Balance to Installment Plan
-- ----------------------------------------------------------------------------
create or replace function public.convert_balance_to_installment(
  p_user_id uuid,
  p_source_debt_id uuid,
  p_plan_name text,
  p_amount numeric,
  p_total_installments integer,
  p_apr numeric default 0,
  p_monthly_installment numeric default null,
  p_start_date date default current_date,
  p_payment_due_day integer default null,
  p_link_to_parent_card boolean default true,
  p_notes text default null,
  p_source_actor text default 'user'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_source public.debts%rowtype;
  v_installment public.debts%rowtype;
  v_tx public.debt_transactions%rowtype;
  v_monthly numeric(14, 2);
  v_due_day integer;
  v_new_source_balance numeric(14, 2);
begin
  select * into v_source
  from public.debts
  where id = p_source_debt_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Source debt account not found or access denied';
  end if;

  v_monthly := coalesce(
    p_monthly_installment,
    round(
      case
        when p_apr > 0 then (p_amount * (1 + (p_apr / 100.0) * (p_total_installments / 12.0))) / p_total_installments
        else p_amount / p_total_installments
      end,
      2
    )
  );

  v_due_day := coalesce(p_payment_due_day, v_source.payment_due_day);

  insert into public.debts (
    user_id,
    parent_debt_id,
    name,
    source,
    debt_type,
    status,
    currency,
    current_balance,
    original_amount,
    apr,
    min_payment_type,
    min_payment_value,
    min_payment_floor,
    statement_day,
    payment_due_day,
    total_installments,
    paid_installments,
    monthly_installment,
    start_date,
    last_four,
    card_style,
    card_network,
    notes
  )
  values (
    p_user_id,
    case when p_link_to_parent_card then v_source.id else null end,
    p_plan_name,
    v_source.source,
    'installment',
    'active',
    v_source.currency,
    p_amount,
    p_amount,
    p_apr,
    'fixed',
    v_monthly,
    0,
    v_source.statement_day,
    v_due_day,
    p_total_installments,
    0,
    v_monthly,
    coalesce(p_start_date, current_date),
    v_source.last_four,
    v_source.card_style,
    'none',
    p_notes
  )
  returning * into v_installment;

  insert into public.debt_transactions (
    user_id,
    debt_id,
    tx_type,
    amount,
    balance_delta,
    tx_date,
    merchant_or_note,
    category,
    source_actor
  )
  values (
    p_user_id,
    v_source.id,
    'installment_conversion',
    p_amount,
    -p_amount,
    coalesce(p_start_date, current_date),
    'Converted to installment: ' || p_plan_name,
    'installment',
    p_source_actor
  )
  returning * into v_tx;

  v_new_source_balance := greatest(0, round(v_source.current_balance - p_amount, 2));

  update public.debts
  set current_balance = v_new_source_balance
  where id = v_source.id and user_id = p_user_id
  returning * into v_source;

  return jsonb_build_object(
    'source_debt', to_jsonb(v_source),
    'installment_debt', to_jsonb(v_installment),
    'conversion_transaction', to_jsonb(v_tx)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic RPC 3: Delete Debt Transaction and Recalculate Balance & Statement
-- ----------------------------------------------------------------------------
create or replace function public.delete_debt_transaction_and_recalculate(
  p_user_id uuid,
  p_transaction_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.debt_transactions%rowtype;
  v_debt public.debts%rowtype;
  v_stmt public.debt_statements%rowtype;
  v_reverted_balance numeric(14, 2);
  v_reverted_paid_inst integer;
  v_reverted_stmt_paid numeric(14, 2);
  v_reverted_stmt_status text;
begin
  select * into v_tx
  from public.debt_transactions
  where id = p_transaction_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Transaction not found or access denied';
  end if;

  select * into v_debt
  from public.debts
  where id = v_tx.debt_id and user_id = p_user_id
  for update;

  delete from public.debt_transactions
  where id = p_transaction_id and user_id = p_user_id;

  v_reverted_balance := greatest(0, round(v_debt.current_balance - v_tx.balance_delta, 2));
  v_reverted_paid_inst := v_debt.paid_installments;

  if v_tx.tx_type = 'payment' and v_debt.debt_type = 'installment' and v_debt.paid_installments is not null then
    v_reverted_paid_inst := greatest(0, v_debt.paid_installments - 1);
  end if;

  update public.debts
  set
    current_balance = v_reverted_balance,
    paid_installments = v_reverted_paid_inst,
    status = case
      when status = 'paid_off' and v_reverted_balance > 0 then 'active'
      else status
    end
  where id = v_debt.id and user_id = p_user_id
  returning * into v_debt;

  if v_tx.statement_id is not null and v_tx.tx_type in ('payment', 'refund') then
    select * into v_stmt
    from public.debt_statements
    where id = v_tx.statement_id and user_id = p_user_id
    for update;

    if found then
      v_reverted_stmt_paid := greatest(0, round(v_stmt.amount_paid - v_tx.amount, 2));
      if v_reverted_stmt_paid >= v_stmt.statement_balance then
        v_reverted_stmt_status := 'paid';
      elsif v_reverted_stmt_paid > 0 then
        v_reverted_stmt_status := 'partial';
      else
        v_reverted_stmt_status := 'unpaid';
      end if;

      update public.debt_statements
      set
        amount_paid = v_reverted_stmt_paid,
        status = v_reverted_stmt_status
      where id = v_stmt.id and user_id = p_user_id;
    end if;
  end if;

  return jsonb_build_object(
    'deleted_transaction_id', p_transaction_id,
    'debt', to_jsonb(v_debt)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Explicit Table & RPC Grants for Supabase Roles
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on table
  public.debts,
  public.debt_statements,
  public.debt_transactions,
  public.api_tokens,
  public.oauth_codes,
  public.oauth_tokens,
  public.mcp_audit_logs
to authenticated, service_role;

grant select on table public.oauth_clients to authenticated;
grant all on table public.oauth_clients to service_role;

grant execute on function public.record_debt_transaction(
  uuid, uuid, text, numeric, numeric, date, uuid, text, text, text
) to authenticated, service_role;

grant execute on function public.convert_balance_to_installment(
  uuid, uuid, text, numeric, integer, numeric, numeric, date, integer, boolean, text, text
) to authenticated, service_role;

grant execute on function public.delete_debt_transaction_and_recalculate(
  uuid, uuid
) to authenticated, service_role;
