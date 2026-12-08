-- Dompet Personal Finance Schema for Supabase (PostgreSQL + Realtime + RLS)
-- Run this in your Supabase SQL Editor to set up tables, triggers, RLS, and Realtime sync.

create extension if not exists "pgcrypto";

-- 1. Profiles (user preferences & primary currency)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  currency text not null default 'IDR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Wallets / Accounts
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash', 'bank', 'ewallet', 'credit')),
  balance numeric(18, 2) not null default 0,
  color text not null default '#10b981',
  icon text not null default 'wallet',
  is_archived boolean not null default false,
  include_in_net_worth boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('income', 'expense')),
  color text not null default '#6366f1',
  icon text not null default 'tag',
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Transactions (Income, Expense, Transfer)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('income', 'expense', 'transfer')),
  amount numeric(18, 2) not null check (amount > 0),
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  to_wallet_id uuid references public.wallets(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  note text not null default '',
  date date not null default current_date,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Monthly Budgets
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  amount numeric(18, 2) not null check (amount > 0),
  month text not null, -- Format: YYYY-MM
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, category_id, month)
);

-- Indexes for fast queries & delta sync
create index if not exists idx_wallets_user on public.wallets(user_id);
create index if not exists idx_categories_user on public.categories(user_id);
create index if not exists idx_transactions_user_date on public.transactions(user_id, date desc);
create index if not exists idx_transactions_user_updated on public.transactions(user_id, updated_at);
create index if not exists idx_budgets_user_month on public.budgets(user_id, month);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;

create policy "Users can manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "Users can manage own wallets" on public.wallets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can manage own categories" on public.categories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can manage own transactions" on public.transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users can manage own budgets" on public.budgets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Atomic Wallet Balance Sync Trigger on Transactions (supports hard & soft deletes)
create or replace function public.sync_wallet_balance()
returns trigger
language plpgsql
security definer
as $$
begin
  -- Revert old transaction effect on hard DELETE or active UPDATE
  if (tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.deleted_at is null)) then
    if old.type = 'income' then
      update public.wallets set balance = balance - old.amount, updated_at = now() where id = old.wallet_id;
    elsif old.type = 'expense' then
      update public.wallets set balance = balance + old.amount, updated_at = now() where id = old.wallet_id;
    elsif old.type = 'transfer' then
      update public.wallets set balance = balance + old.amount, updated_at = now() where id = old.wallet_id;
      if old.to_wallet_id is not null then
        update public.wallets set balance = balance - old.amount, updated_at = now() where id = old.to_wallet_id;
      end if;
    end if;
  end if;

  -- Apply new transaction effect on active INSERT or active UPDATE
  if ((tg_op = 'INSERT' and new.deleted_at is null) or (tg_op = 'UPDATE' and new.deleted_at is null)) then
    if new.type = 'income' then
      update public.wallets set balance = balance + new.amount, updated_at = now() where id = new.wallet_id;
    elsif new.type = 'expense' then
      update public.wallets set balance = balance - new.amount, updated_at = now() where id = new.wallet_id;
    elsif new.type = 'transfer' then
      update public.wallets set balance = balance - new.amount, updated_at = now() where id = new.wallet_id;
      if new.to_wallet_id is not null then
        update public.wallets set balance = balance + new.amount, updated_at = now() where id = new.to_wallet_id;
      end if;
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sync_wallet_balance on public.transactions;
create trigger trg_sync_wallet_balance
  after insert or update or delete on public.transactions
  for each row execute function public.sync_wallet_balance();

-- Seed default profile, wallets, and categories for newly registered users
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, currency)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'IDR'
  )
  on conflict (id) do nothing;

  insert into public.wallets (user_id, name, type, balance, color, icon) values
    (new.id, 'Cash', 'cash', 0, '#10b981', 'banknote'),
    (new.id, 'Main Bank', 'bank', 0, '#3b82f6', 'landmark');

  insert into public.categories (user_id, name, type, color, icon) values
    (new.id, 'Salary', 'income', '#10b981', 'briefcase'),
    (new.id, 'Freelance', 'income', '#06b6d4', 'laptop'),
    (new.id, 'Investments', 'income', '#8b5cf6', 'trending-up'),
    (new.id, 'Food & Dining', 'expense', '#f97316', 'utensils'),
    (new.id, 'Transport', 'expense', '#3b82f6', 'car'),
    (new.id, 'Housing & Bills', 'expense', '#ec4899', 'home'),
    (new.id, 'Shopping', 'expense', '#a855f7', 'shopping-bag'),
    (new.id, 'Health', 'expense', '#ef4444', 'heart-pulse'),
    (new.id, 'Entertainment', 'expense', '#eab308', 'gamepad-2');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable Realtime replication for multi-device instant sync
alter publication supabase_realtime add table public.profiles;
alter publication supabase_realtime add table public.wallets;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.budgets;

-- Grant table permissions to authenticated users (RLS still enforces per-user isolation)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.wallets to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.transactions to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
