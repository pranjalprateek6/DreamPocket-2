-- DreamPocket schema. Every balance in here is simulated: no real money is held or moved.
--
-- Rules the schema enforces:
--   * wallets.balance = wallets.unallocated + sum(savings_goals.saved_amount), checked on commit
--   * balances can never go negative
--   * one ledger row per movement in savings_allocations (goal_id null = Unallocated)
--   * the API can only read rows; every write goes through a function in the next migration

create schema if not exists app_private;

-- People -------------------------------------------------------------------

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user', 'admin')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.profiles (
  user_id uuid primary key references public.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 80),
  avatar_url text check (avatar_url is null or (avatar_url like 'data:image/%' and char_length(avatar_url) < 400000)),
  theme text not null default 'midnight' check (theme in ('midnight', 'black', 'daylight')),
  notification_prefs jsonb not null default
    '{"savings": true, "rewards": true, "payments": true, "deals": true, "reminders": true}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.wallets (
  user_id uuid primary key references public.users (id) on delete cascade,
  balance numeric(14, 2) not null default 0 check (balance >= 0),
  unallocated numeric(14, 2) not null default 0 check (unallocated >= 0),
  updated_at timestamptz not null default now()
);

-- Configuration managed by admins --------------------------------------------

create table public.app_settings (
  key text primary key,
  value numeric not null check (value >= 0),
  label text not null,
  help text not null default ''
);

create table public.subscription_plans (
  code text primary key,
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  goal_limit integer check (goal_limit is null or goal_limit > 0),
  coin_multiplier numeric(4, 2) not null default 1 check (coin_multiplier between 1 and 10),
  features jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.milestone_rules (
  percent integer primary key check (percent between 1 and 100),
  title text not null,
  coins integer not null check (coins between 0 and 100000),
  grants_voucher boolean not null default false,
  enabled boolean not null default true
);

-- Savings ------------------------------------------------------------------

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  target_amount numeric(14, 2) not null check (target_amount > 0),
  saved_amount numeric(14, 2) not null default 0 check (saved_amount >= 0),
  category text not null check (category in
    ('Technology', 'Gaming', 'Travel', 'Shopping', 'Education', 'Emergency Fund', 'Vehicle', 'Other')),
  description text not null default '' check (char_length(description) <= 280),
  target_date date not null,
  cover text not null default 'orbit',
  cover_image text check (cover_image is null or (cover_image like 'data:image/%' and char_length(cover_image) < 400000)),
  theme text not null default 'emerald' check (theme in ('emerald', 'steel', 'brass', 'clay', 'slate')),
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'archived')),
  completed_early boolean not null default false,
  client_key text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  archived_at timestamptz,
  unique (user_id, client_key),
  unique (id, user_id)
);
create index savings_goals_user_idx on public.savings_goals (user_id, status);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  type text not null check (type in
    ('deposit', 'allocation', 'reallocation', 'payment', 'refund', 'cashback', 'cashback_reversal', 'reward', 'subscription')),
  status text not null check (status in ('success', 'pending', 'failed', 'refunded')),
  amount numeric(14, 2) not null check (amount >= 0),
  description text not null,
  merchant text,
  goal_id uuid,
  to_goal_id uuid,
  parent_id uuid references public.transactions (id) on delete cascade,
  idempotency_key text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade,
  foreign key (to_goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);
create index transactions_user_idx on public.transactions (user_id, created_at desc);
create index transactions_goal_idx on public.transactions (goal_id);
create index transactions_to_goal_idx on public.transactions (to_goal_id);
create unique index transactions_one_refund_idx on public.transactions (parent_id) where type = 'refund';

create table public.savings_allocations (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  goal_id uuid,
  amount numeric(14, 2) not null check (amount <> 0),
  balance_after numeric(14, 2) not null check (balance_after >= 0),
  created_at timestamptz not null default now(),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);
create index savings_allocations_user_idx on public.savings_allocations (user_id, created_at desc);
create index savings_allocations_goal_idx on public.savings_allocations (goal_id);
create index savings_allocations_tx_idx on public.savings_allocations (transaction_id);

create table public.auto_save_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  goal_id uuid not null,
  amount numeric(14, 2) not null check (amount > 0),
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly')),
  next_run_at timestamptz not null,
  active boolean not null default true,
  last_run_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, goal_id),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);

-- Membership ---------------------------------------------------------------

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  plan_code text not null references public.subscription_plans (code),
  status text not null check (status in ('active', 'cancelling', 'expired')),
  price numeric(10, 2) not null check (price >= 0),
  started_at timestamptz not null default now(),
  renews_at timestamptz not null,
  ended_at timestamptz
);
create unique index subscriptions_one_live_idx on public.subscriptions (user_id) where status in ('active', 'cancelling');
create index subscriptions_user_idx on public.subscriptions (user_id, started_at desc);

-- Rewards ------------------------------------------------------------------

create table public.dreamcoins_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
  amount integer not null check (amount <> 0),
  kind text not null check (kind in
    ('welcome', 'milestone', 'challenge', 'streak', 'purchase', 'promotion', 'redemption', 'reversal')),
  description text not null,
  ref_key text not null,
  goal_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, ref_key)
);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  merchant text not null,
  category text not null check (category in
    ('Shopping', 'Fashion', 'Food', 'Gaming', 'Electronics', 'Travel', 'Cashback')),
  description text not null default '',
  terms text not null default '',
  value_label text not null,
  unlock text not null check (unlock in ('coins', 'milestone')),
  coin_cost integer not null default 0 check (coin_cost >= 0),
  plus_only boolean not null default false,
  valid_days integer not null default 30 check (valid_days between 1 and 365),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (unlock = 'milestone' or coin_cost > 0)
);

create table public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  reward_id uuid not null references public.rewards (id),
  source text not null check (source in ('coins', 'milestone', 'purchase', 'promotion')),
  source_label text not null default '',
  goal_id uuid,
  transaction_id uuid references public.transactions (id) on delete set null,
  status text not null check (status in ('available', 'claimed', 'redeemed', 'expired')),
  code text unique,
  coins_spent integer not null default 0 check (coins_spent >= 0),
  client_key text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  redeemed_at timestamptz,
  unique (user_id, client_key),
  check (status not in ('claimed', 'redeemed') or code is not null)
);
create index reward_redemptions_user_idx on public.reward_redemptions (user_id, created_at desc);
create index reward_redemptions_reward_idx on public.reward_redemptions (reward_id);

create table public.milestone_claims (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  goal_id uuid not null,
  percent integer not null,
  coins integer not null default 0,
  redemption_id uuid references public.reward_redemptions (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (goal_id, percent),
  foreign key (goal_id, user_id) references public.savings_goals (id, user_id) on delete cascade
);
create index milestone_claims_user_idx on public.milestone_claims (user_id);

-- Deals --------------------------------------------------------------------

create table public.merchant_offers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  merchant text not null,
  category text not null check (category in ('Electronics', 'Fashion', 'Food', 'Gaming', 'Travel', 'Shopping')),
  title text not null,
  description text not null default '',
  kind text not null check (kind in ('cashback_percent', 'cashback_flat', 'discount_percent')),
  percent numeric(5, 2) not null default 0 check (percent between 0 and 100),
  flat_amount numeric(10, 2) not null default 0 check (flat_amount >= 0),
  min_spend numeric(10, 2) not null default 0 check (min_spend >= 0),
  max_benefit numeric(10, 2) not null default 0 check (max_benefit >= 0),
  uses_per_user integer not null default 3 check (uses_per_user between 1 and 1000),
  bonus_reward_id uuid references public.rewards (id) on delete set null,
  plus_only boolean not null default false,
  active boolean not null default true,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (kind = 'cashback_flat' or percent > 0),
  check (kind <> 'cashback_flat' or flat_amount > 0)
);

create table public.offer_activations (
  user_id uuid not null references public.users (id) on delete cascade,
  offer_id uuid not null references public.merchant_offers (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, offer_id)
);

create table public.cashback_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  transaction_id uuid not null unique references public.transactions (id) on delete cascade,
  offer_id uuid references public.merchant_offers (id) on delete set null,
  merchant text not null,
  amount numeric(14, 2) not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected')),
  reason text not null default '',
  due_at timestamptz not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index cashback_records_user_idx on public.cashback_records (user_id, status);

-- Challenges ---------------------------------------------------------------

create table public.saving_challenges (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  kind text not null check (kind in
    ('daily_amount', 'weekly_amount', 'streak', 'goal_percent', 'complete_goal', 'goal_count')),
  target integer not null check (target > 0),
  min_amount numeric(10, 2) not null default 0 check (min_amount >= 0),
  duration_days integer not null check (duration_days between 1 and 730),
  reward_coins integer not null check (reward_coins between 0 and 100000),
  plus_only boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.user_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  challenge_id uuid not null references public.saving_challenges (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'expired')),
  progress integer not null default 0 check (progress >= 0),
  coins_awarded integer not null default 0,
  joined_at timestamptz not null default now(),
  deadline timestamptz not null,
  completed_at timestamptz,
  unique (user_id, challenge_id)
);

-- Notifications ------------------------------------------------------------

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  kind text not null check (kind in ('savings', 'rewards', 'payments', 'deals', 'reminders', 'account')),
  title text not null,
  body text not null default '',
  link text not null default '',
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- The fundamental rule, checked when each transaction commits -------------------

create function app_private.assert_wallet_balanced() returns trigger
language plpgsql security definer set search_path = '' as $$
declare w public.wallets; pockets numeric; ledger numeric;
begin
  select * into w from public.wallets where user_id = new.user_id;
  if not found then return null; end if;
  select coalesce(sum(saved_amount), 0) into pockets from public.savings_goals where user_id = new.user_id;
  select coalesce(sum(amount), 0) into ledger from public.savings_allocations where user_id = new.user_id;
  if w.balance <> w.unallocated + pockets or w.balance <> ledger then
    raise exception 'Ledger out of balance: wallet %, unallocated %, pockets %, ledger %',
      w.balance, w.unallocated, pockets, ledger;
  end if;
  return null;
end $$;

create constraint trigger wallets_balanced after insert or update on public.wallets
  deferrable initially deferred for each row execute function app_private.assert_wallet_balanced();
create constraint trigger goals_balanced after insert or update of saved_amount on public.savings_goals
  deferrable initially deferred for each row execute function app_private.assert_wallet_balanced();
create constraint trigger ledger_balanced after insert on public.savings_allocations
  deferrable initially deferred for each row execute function app_private.assert_wallet_balanced();

-- Access control: read your own rows, write nothing directly --------------------

create function app_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.users where id = (select auth.uid()) and role = 'admin')
$$;

revoke all on schema app_private from public;
grant usage on schema app_private to authenticated;
grant execute on function app_private.is_admin() to authenticated;
revoke execute on function app_private.is_admin() from public;
revoke execute on function app_private.assert_wallet_balanced() from public;

do $$
declare t text;
begin
  foreach t in array array[
    'users', 'profiles', 'wallets', 'savings_goals', 'transactions', 'savings_allocations', 'auto_save_rules',
    'subscriptions', 'dreamcoins_ledger', 'reward_redemptions', 'milestone_claims', 'offer_activations',
    'cashback_records', 'user_challenges', 'notifications'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format(
      'create policy "Read own rows" on public.%I for select to authenticated using (%I = (select auth.uid()) or (select app_private.is_admin()))',
      t, case when t = 'users' then 'id' else 'user_id' end);
  end loop;

  foreach t in array array['app_settings', 'subscription_plans', 'milestone_rules'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "Read configuration" on public.%I for select to authenticated using (true)', t);
  end loop;

  -- Inactive catalogue rows stay readable so past vouchers and cashback keep their names.
  foreach t in array array['rewards', 'merchant_offers', 'saving_challenges'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "Read catalogue" on public.%I for select to authenticated using (true)', t);
  end loop;
end $$;
