-- ============================================================================
-- Personal Super App — Phase 2 Migration (Strictly Additive / Non-Breaking)
-- Module 2: Cash Flow (Accounts, Categories, Budgets, Transactions, Receipts)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Cash Flow User Settings (Payday cycle, Savings target, Receipt auto-post)
-- ----------------------------------------------------------------------------
create table if not exists public.cashflow_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payday_start_day integer not null default 1 check (payday_start_day between 1 and 28),
  monthly_savings_target numeric(14, 2) not null default 0 check (monthly_savings_target >= 0),
  default_currency text not null default 'THB',
  auto_post_receipts boolean not null default false,
  auto_post_min_confidence numeric(4, 3) not null default 0.900 check (auto_post_min_confidence >= 0.500 and auto_post_min_confidence <= 1.000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_cashflow_settings_updated_at on public.cashflow_settings;
create trigger trg_cashflow_settings_updated_at
  before update on public.cashflow_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Cash Flow Accounts & Wallets (Bank, E-Wallet, Cash, Savings)
-- ----------------------------------------------------------------------------
create table if not exists public.cashflow_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  provider text not null,
  account_type text not null check (account_type in ('bank', 'e_wallet', 'cash', 'savings')),
  currency text not null default 'THB',
  current_balance numeric(14, 2) not null default 0,
  last_four text check (last_four is null or last_four ~ '^[0-9]{4}$'),
  color_token text not null default 'slate_navy' check (
    color_token in ('slate_navy', 'emerald', 'plum', 'cobalt', 'gold', 'crimson', 'teal', 'amber', 'rose', 'obsidian')
  ),
  is_default boolean not null default false,
  is_archived boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cf_accounts_user on public.cashflow_accounts(user_id, is_archived, created_at);

drop trigger if exists trg_cashflow_accounts_updated_at on public.cashflow_accounts;
create trigger trg_cashflow_accounts_updated_at
  before update on public.cashflow_accounts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Customizable Cash Flow Categories
-- ----------------------------------------------------------------------------
create table if not exists public.cashflow_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  kind text not null check (kind in ('expense', 'income')),
  icon text not null default 'tag',
  color text not null default '#00324B',
  is_system boolean not null default false,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, slug)
);

create index if not exists idx_cf_categories_user on public.cashflow_categories(user_id, kind, is_archived);

drop trigger if exists trg_cashflow_categories_updated_at on public.cashflow_categories;
create trigger trg_cashflow_categories_updated_at
  before update on public.cashflow_categories
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Monthly Category Budgets
-- ----------------------------------------------------------------------------
create table if not exists public.cashflow_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.cashflow_categories(id) on delete cascade,
  monthly_limit numeric(14, 2) not null default 0 check (monthly_limit >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id)
);

create index if not exists idx_cf_budgets_user on public.cashflow_budgets(user_id);

drop trigger if exists trg_cashflow_budgets_updated_at on public.cashflow_budgets;
create trigger trg_cashflow_budgets_updated_at
  before update on public.cashflow_budgets
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Ingested Receipts & Thai Bank E-Slips
-- ----------------------------------------------------------------------------
create table if not exists public.cashflow_receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'auto_posted', 'discarded', 'failed')),
  ingestion_channel text not null default 'web_upload' check (
    ingestion_channel in ('gallery_background', 'gallery_manual', 'share_sheet', 'camera', 'web_upload')
  ),
  image_path text not null,
  image_sha256 text not null,
  provider_ref_id text,
  qr_raw_payload text,
  parsed_payload jsonb,
  confidence numeric(4, 3) not null default 0 check (confidence >= 0 and confidence <= 1),
  device_asset_id text,
  error_message text,
  linked_transaction_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, image_sha256)
);

create index if not exists idx_cf_receipts_user_status on public.cashflow_receipts(user_id, status, created_at desc);
create unique index if not exists idx_cf_receipts_user_provider_ref
  on public.cashflow_receipts(user_id, provider_ref_id)
  where provider_ref_id is not null and status <> 'discarded';

drop trigger if exists trg_cashflow_receipts_updated_at on public.cashflow_receipts;
create trigger trg_cashflow_receipts_updated_at
  before update on public.cashflow_receipts
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. Cash Flow Transactions (with Optional Atomic Two-Way Debt Tracker Link)
-- ----------------------------------------------------------------------------
create table if not exists public.cashflow_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tx_type text not null check (tx_type in ('income', 'expense', 'transfer', 'debt_payment', 'adjustment')),
  account_id uuid references public.cashflow_accounts(id) on delete set null,
  to_account_id uuid references public.cashflow_accounts(id) on delete set null,
  linked_debt_id uuid references public.debts(id) on delete set null,
  linked_debt_tx_id uuid references public.debt_transactions(id) on delete set null,
  receipt_id uuid references public.cashflow_receipts(id) on delete set null,
  category_id uuid references public.cashflow_categories(id) on delete set null,
  category_name text,
  amount numeric(14, 2) not null check (amount > 0),
  balance_delta numeric(14, 2) not null,
  tx_date date not null default current_date,
  merchant_or_note text,
  source_actor text not null default 'user' check (
    source_actor in ('user', 'mobile_auto', 'mobile_share', 'mcp_oauth', 'mcp_pat')
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_cf_tx_user_date on public.cashflow_transactions(user_id, tx_date desc, created_at desc);
create index if not exists idx_cf_tx_user_account on public.cashflow_transactions(user_id, account_id, tx_date desc);
create index if not exists idx_cf_tx_user_category on public.cashflow_transactions(user_id, category_id, tx_date desc);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'fk_cf_receipts_linked_transaction'
  ) then
    alter table public.cashflow_receipts
      add constraint fk_cf_receipts_linked_transaction
      foreign key (linked_transaction_id) references public.cashflow_transactions(id) on delete set null;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.cashflow_settings enable row level security;
alter table public.cashflow_accounts enable row level security;
alter table public.cashflow_categories enable row level security;
alter table public.cashflow_budgets enable row level security;
alter table public.cashflow_receipts enable row level security;
alter table public.cashflow_transactions enable row level security;

drop policy if exists "cf_settings_owner_all" on public.cashflow_settings;
create policy "cf_settings_owner_all" on public.cashflow_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cf_accounts_owner_all" on public.cashflow_accounts;
create policy "cf_accounts_owner_all" on public.cashflow_accounts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cf_categories_owner_all" on public.cashflow_categories;
create policy "cf_categories_owner_all" on public.cashflow_categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cf_budgets_owner_all" on public.cashflow_budgets;
create policy "cf_budgets_owner_all" on public.cashflow_budgets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cf_receipts_owner_all" on public.cashflow_receipts;
create policy "cf_receipts_owner_all" on public.cashflow_receipts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "cf_transactions_owner_all" on public.cashflow_transactions;
create policy "cf_transactions_owner_all" on public.cashflow_transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Private Supabase Storage Bucket for Compressed Receipt Images
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts',
  'receipts',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "receipts_owner_select" on storage.objects;
create policy "receipts_owner_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_owner_insert" on storage.objects;
create policy "receipts_owner_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_owner_update" on storage.objects;
create policy "receipts_owner_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "receipts_owner_delete" on storage.objects;
create policy "receipts_owner_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);

-- ----------------------------------------------------------------------------
-- Atomic RPC 1: Record Cash Flow Transaction (+ Optional Two-Way Debt Sync)
-- ----------------------------------------------------------------------------
create or replace function public.record_cashflow_transaction(
  p_user_id uuid,
  p_tx_type text,
  p_amount numeric,
  p_balance_delta numeric,
  p_tx_date date default current_date,
  p_account_id uuid default null,
  p_to_account_id uuid default null,
  p_linked_debt_id uuid default null,
  p_statement_id uuid default null,
  p_receipt_id uuid default null,
  p_category_id uuid default null,
  p_category_name text default null,
  p_merchant_or_note text default null,
  p_source_actor text default 'user'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_account public.cashflow_accounts%rowtype;
  v_to_account public.cashflow_accounts%rowtype;
  v_tx public.cashflow_transactions%rowtype;
  v_debt_result jsonb := null;
  v_linked_debt_tx_id uuid := null;
  v_debt_actor text;
  v_cat_name text := p_category_name;
begin
  -- Map mobile source actors to Phase 1 debt_transactions actor values for full backward compatibility
  v_debt_actor := case
    when p_source_actor in ('mcp_oauth', 'mcp_pat') then p_source_actor
    else 'user'
  end;

  if p_category_id is not null and (v_cat_name is null or length(trim(v_cat_name)) = 0) then
    select name into v_cat_name
    from public.cashflow_categories
    where id = p_category_id and user_id = p_user_id;
  end if;

  -- Lock & update primary liquid account when provided
  if p_account_id is not null then
    select * into v_account
    from public.cashflow_accounts
    where id = p_account_id and user_id = p_user_id
    for update;

    if not found then
      raise exception 'Cashflow account not found or access denied';
    end if;

    update public.cashflow_accounts
    set current_balance = round(v_account.current_balance + p_balance_delta, 2)
    where id = p_account_id and user_id = p_user_id
    returning * into v_account;
  end if;

  -- Handle internal transfer destination
  if p_tx_type = 'transfer' then
    if p_to_account_id is null or p_to_account_id = p_account_id then
      raise exception 'Transfer requires a valid distinct destination account';
    end if;

    select * into v_to_account
    from public.cashflow_accounts
    where id = p_to_account_id and user_id = p_user_id
    for update;

    if not found then
      raise exception 'Destination cashflow account not found or access denied';
    end if;

    update public.cashflow_accounts
    set current_balance = round(v_to_account.current_balance + p_amount, 2)
    where id = p_to_account_id and user_id = p_user_id
    returning * into v_to_account;
  end if;

  -- Optional two-way atomic sync with Module 1 (Debt Tracker)
  if p_tx_type = 'debt_payment' and p_linked_debt_id is not null then
    v_debt_result := public.record_debt_transaction(
      p_user_id,
      p_linked_debt_id,
      'payment',
      p_amount,
      -p_amount,
      coalesce(p_tx_date, current_date),
      p_statement_id,
      coalesce(p_merchant_or_note, 'Paid from ' || coalesce(v_account.name, 'Cashflow')),
      'Payment',
      v_debt_actor
    );
    v_linked_debt_tx_id := (v_debt_result -> 'transaction' ->> 'id')::uuid;
  elsif p_tx_type = 'expense' and p_account_id is null and p_linked_debt_id is not null then
    v_debt_result := public.record_debt_transaction(
      p_user_id,
      p_linked_debt_id,
      'charge',
      p_amount,
      p_amount,
      coalesce(p_tx_date, current_date),
      null,
      p_merchant_or_note,
      v_cat_name,
      v_debt_actor
    );
    v_linked_debt_tx_id := (v_debt_result -> 'transaction' ->> 'id')::uuid;
  end if;

  insert into public.cashflow_transactions (
    user_id,
    tx_type,
    account_id,
    to_account_id,
    linked_debt_id,
    linked_debt_tx_id,
    receipt_id,
    category_id,
    category_name,
    amount,
    balance_delta,
    tx_date,
    merchant_or_note,
    source_actor
  )
  values (
    p_user_id,
    p_tx_type,
    p_account_id,
    p_to_account_id,
    p_linked_debt_id,
    v_linked_debt_tx_id,
    p_receipt_id,
    p_category_id,
    v_cat_name,
    p_amount,
    p_balance_delta,
    coalesce(p_tx_date, current_date),
    p_merchant_or_note,
    p_source_actor
  )
  returning * into v_tx;

  return jsonb_build_object(
    'transaction', to_jsonb(v_tx),
    'account', case when p_account_id is not null then to_jsonb(v_account) else null end,
    'to_account', case when p_to_account_id is not null then to_jsonb(v_to_account) else null end,
    'debt', case when v_debt_result is not null then v_debt_result -> 'debt' else null end
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic RPC 2: Delete Cash Flow Transaction & Roll Back Account + Debt Sync
-- ----------------------------------------------------------------------------
create or replace function public.delete_cashflow_transaction_and_recalculate(
  p_user_id uuid,
  p_transaction_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.cashflow_transactions%rowtype;
  v_account public.cashflow_accounts%rowtype;
  v_to_account public.cashflow_accounts%rowtype;
  v_debt_result jsonb := null;
begin
  select * into v_tx
  from public.cashflow_transactions
  where id = p_transaction_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Cashflow transaction not found or access denied';
  end if;

  if v_tx.receipt_id is not null then
    update public.cashflow_receipts
    set
      linked_transaction_id = null,
      status = case when status in ('approved', 'auto_posted') then 'pending' else status end
    where id = v_tx.receipt_id and user_id = p_user_id;
  end if;

  delete from public.cashflow_transactions
  where id = p_transaction_id and user_id = p_user_id;

  if v_tx.account_id is not null then
    select * into v_account
    from public.cashflow_accounts
    where id = v_tx.account_id and user_id = p_user_id
    for update;

    if found then
      update public.cashflow_accounts
      set current_balance = round(v_account.current_balance - v_tx.balance_delta, 2)
      where id = v_account.id and user_id = p_user_id
      returning * into v_account;
    end if;
  end if;

  if v_tx.tx_type = 'transfer' and v_tx.to_account_id is not null then
    select * into v_to_account
    from public.cashflow_accounts
    where id = v_tx.to_account_id and user_id = p_user_id
    for update;

    if found then
      update public.cashflow_accounts
      set current_balance = round(v_to_account.current_balance - v_tx.amount, 2)
      where id = v_to_account.id and user_id = p_user_id
      returning * into v_to_account;
    end if;
  end if;

  if v_tx.linked_debt_tx_id is not null then
    v_debt_result := public.delete_debt_transaction_and_recalculate(
      p_user_id,
      v_tx.linked_debt_tx_id
    );
  end if;

  return jsonb_build_object(
    'deleted_transaction_id', p_transaction_id,
    'account', case when v_tx.account_id is not null then to_jsonb(v_account) else null end,
    'to_account', case when v_tx.to_account_id is not null then to_jsonb(v_to_account) else null end,
    'debt', case when v_debt_result is not null then v_debt_result -> 'debt' else null end
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic RPC 3: Approve (or Auto-Post) Receipt -> Cash Flow Transaction
-- ----------------------------------------------------------------------------
create or replace function public.approve_cashflow_receipt(
  p_user_id uuid,
  p_receipt_id uuid,
  p_target_status text,
  p_tx_type text,
  p_amount numeric,
  p_balance_delta numeric,
  p_tx_date date default current_date,
  p_account_id uuid default null,
  p_to_account_id uuid default null,
  p_linked_debt_id uuid default null,
  p_statement_id uuid default null,
  p_category_id uuid default null,
  p_category_name text default null,
  p_merchant_or_note text default null,
  p_source_actor text default 'user'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_receipt public.cashflow_receipts%rowtype;
  v_tx_result jsonb;
  v_tx_id uuid;
begin
  if p_target_status not in ('approved', 'auto_posted') then
    raise exception 'Invalid target receipt status: %', p_target_status;
  end if;

  select * into v_receipt
  from public.cashflow_receipts
  where id = p_receipt_id and user_id = p_user_id
  for update;

  if not found then
    raise exception 'Receipt not found or access denied';
  end if;

  if v_receipt.status not in ('pending', 'failed') then
    raise exception 'Receipt is already % and cannot be approved again', v_receipt.status;
  end if;

  v_tx_result := public.record_cashflow_transaction(
    p_user_id,
    p_tx_type,
    p_amount,
    p_balance_delta,
    coalesce(p_tx_date, current_date),
    p_account_id,
    p_to_account_id,
    p_linked_debt_id,
    p_statement_id,
    p_receipt_id,
    p_category_id,
    p_category_name,
    p_merchant_or_note,
    p_source_actor
  );

  v_tx_id := (v_tx_result -> 'transaction' ->> 'id')::uuid;

  update public.cashflow_receipts
  set
    status = p_target_status,
    linked_transaction_id = v_tx_id,
    error_message = null
  where id = p_receipt_id and user_id = p_user_id
  returning * into v_receipt;

  return jsonb_build_object(
    'receipt', to_jsonb(v_receipt),
    'transaction', v_tx_result -> 'transaction',
    'account', v_tx_result -> 'account',
    'to_account', v_tx_result -> 'to_account',
    'debt', v_tx_result -> 'debt'
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Explicit Table & RPC Grants for Supabase Roles
-- ----------------------------------------------------------------------------
grant select, insert, update, delete on table
  public.cashflow_settings,
  public.cashflow_accounts,
  public.cashflow_categories,
  public.cashflow_budgets,
  public.cashflow_receipts,
  public.cashflow_transactions
to authenticated, service_role;

grant execute on function public.record_cashflow_transaction(
  uuid, text, numeric, numeric, date, uuid, uuid, uuid, uuid, uuid, uuid, text, text, text
) to authenticated, service_role;

grant execute on function public.delete_cashflow_transaction_and_recalculate(
  uuid, uuid
) to authenticated, service_role;

grant execute on function public.approve_cashflow_receipt(
  uuid, uuid, text, text, numeric, numeric, date, uuid, uuid, uuid, uuid, uuid, text, text, text
) to authenticated, service_role;
