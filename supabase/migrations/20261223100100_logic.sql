-- DreamPocket business logic.
--
-- app_private.*  internal helpers. Not exposed by the API and not executable by app users.
-- public.*       the API. Each function resolves the caller from auth.uid() and only touches their rows.
--
-- Every money movement: lock the wallet row, check the idempotency key, validate, then post ledger rows.

-- Helpers ------------------------------------------------------------------

create function app_private.fail(message text, code text default 'INVALID') returns void
language plpgsql as $$
begin
  raise exception using message = message, errcode = 'P0001', hint = code;
end $$;

create function app_private.uid() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then perform app_private.fail('Your session has ended. Log in again.', 'AUTH'); end if;
  return v;
end $$;

create function app_private.require_admin() returns uuid
language plpgsql stable set search_path = '' as $$
declare v uuid := app_private.uid();
begin
  if not app_private.is_admin() then perform app_private.fail('Only admins can do this.', 'FORBIDDEN'); end if;
  return v;
end $$;

create function app_private.setting(k text) returns numeric
language sql stable set search_path = '' as $$ select value from public.app_settings where key = k $$;

create function app_private.ist(ts timestamptz) returns date
language sql immutable set search_path = '' as $$ select (ts at time zone 'Asia/Kolkata')::date $$;

create function app_private.rupees(n numeric) returns text
language plpgsql immutable set search_path = '' as $$
declare whole text := trunc(n)::bigint::text; paise int := round((n - trunc(n)) * 100); head text; tail text;
begin
  if char_length(whole) > 3 then
    tail := right(whole, 3);
    head := left(whole, char_length(whole) - 3);
    head := reverse(regexp_replace(reverse(head), '(\d{2})(?=\d)', '\1,', 'g'));
    whole := head || ',' || tail;
  end if;
  return '₹' || whole || case when paise > 0 then '.' || lpad(paise::text, 2, '0') else '' end;
end $$;

create function app_private.check_amount(n numeric) returns void
language plpgsql set search_path = '' as $$
begin
  if n is null or n <= 0 then perform app_private.fail('Enter an amount above ₹0.', 'AMOUNT'); end if;
  if n <> round(n, 2) then perform app_private.fail('Use at most two decimal places.', 'AMOUNT'); end if;
  if n > 10000000 then perform app_private.fail('The demo limit is ₹1,00,00,000 per transaction.', 'AMOUNT'); end if;
end $$;

create function app_private.check_key(k text) returns void
language plpgsql set search_path = '' as $$
begin
  if k is null or char_length(k) not between 8 and 80 then
    perform app_private.fail('This request is missing its reference. Reload and try again.', 'KEY');
  end if;
end $$;

create function app_private.lock_wallet(u uuid) returns public.wallets
language plpgsql set search_path = '' as $$
declare w public.wallets;
begin
  select * into w from public.wallets where user_id = u for update;
  if not found then perform app_private.fail('No wallet exists for this account.', 'NOT_FOUND'); end if;
  return w;
end $$;

create function app_private.own_goal(u uuid, g uuid) returns public.savings_goals
language plpgsql set search_path = '' as $$
declare r public.savings_goals;
begin
  select * into r from public.savings_goals where id = g and user_id = u for update;
  if not found then perform app_private.fail('That pocket does not exist.', 'NOT_FOUND'); end if;
  return r;
end $$;

create function app_private.current_plan(u uuid) returns public.subscription_plans
language sql stable set search_path = '' as $$
  select p.* from public.subscription_plans p
  where p.code = coalesce((
    select s.plan_code from public.subscriptions s
    where s.user_id = u and s.status in ('active', 'cancelling') limit 1), 'free')
$$;

create function app_private.is_plus(u uuid) returns boolean
language sql stable set search_path = '' as $$ select (app_private.current_plan(u)).code <> 'free' $$;

create function app_private.new_code(merchant text) returns text
language sql volatile set search_path = '' as $$
  select 'DEMO-' || rpad(left(upper(regexp_replace(merchant, '[^A-Za-z]', '', 'g')), 4), 4, 'X') || '-' ||
         upper(left(replace(gen_random_uuid()::text, '-', ''), 8))
$$;

create function app_private.notify(u uuid, k text, t text, b text, l text default '', dedupe text default null,
  ts timestamptz default now()) returns void
language plpgsql set search_path = '' as $$
begin
  if k <> 'account' and exists (
    select 1 from public.profiles where user_id = u and (notification_prefs ->> k) = 'false') then
    return;
  end if;
  insert into public.notifications (user_id, kind, title, body, link, dedupe_key, created_at)
  values (u, k, t, b, l, dedupe, ts) on conflict (user_id, dedupe_key) do nothing;
end $$;

-- Ledger -------------------------------------------------------------------

create function app_private.new_tx(u uuid, kind text, st text, amt numeric, descr text, k text,
  g uuid default null, g2 uuid default null, shop text default null, parent uuid default null,
  m jsonb default '{}'::jsonb, ts timestamptz default now()) returns uuid
language sql set search_path = '' as $$
  insert into public.transactions
    (user_id, type, status, amount, description, idempotency_key, goal_id, to_goal_id, merchant, parent_id, meta, created_at)
  values (u, kind, st, amt, descr, k, g, g2, shop, parent, m, ts) returning id
$$;

-- Moves one leg of a transaction. goal null means Unallocated.
create function app_private.post(u uuid, tx uuid, g uuid, delta numeric, ts timestamptz default now()) returns void
language plpgsql set search_path = '' as $$
declare after numeric;
begin
  if g is null then
    update public.wallets set unallocated = unallocated + delta, balance = balance + delta, updated_at = now()
    where user_id = u returning unallocated into after;
  else
    update public.savings_goals set saved_amount = saved_amount + delta
    where id = g and user_id = u returning saved_amount into after;
    if not found then perform app_private.fail('That pocket does not exist.', 'NOT_FOUND'); end if;
    update public.wallets set balance = balance + delta, updated_at = now() where user_id = u;
  end if;
  insert into public.savings_allocations (user_id, transaction_id, goal_id, amount, balance_after, created_at)
  values (u, tx, g, delta, after, ts);
end $$;

-- DreamCoins -----------------------------------------------------------------

create function app_private.coins(u uuid) returns integer
language sql stable set search_path = '' as $$
  select coalesce(sum(amount), 0)::int from public.dreamcoins_ledger where user_id = u
$$;

-- Returns the coins credited, or 0 when this ref_key was already rewarded.
create function app_private.award_coins(u uuid, base numeric, k text, descr text, ref text,
  g uuid default null, ts timestamptz default now()) returns integer
language plpgsql set search_path = '' as $$
declare total int;
begin
  total := floor(base * case when k in ('milestone', 'challenge', 'streak', 'purchase')
                             then (app_private.current_plan(u)).coin_multiplier else 1 end);
  if total <= 0 then return 0; end if;
  insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key, goal_id, created_at)
  values (u, total, k, descr, ref, g, ts) on conflict (user_id, ref_key) do nothing;
  if not found then return 0; end if;
  return total;
end $$;

-- Streaks and challenges -------------------------------------------------------

-- Net amount moved into pockets per day, Indian time. Archiving a pocket is not counted against you.
create function app_private.savings_by_day(u uuid) returns table (day date, net numeric)
language sql stable set search_path = '' as $$
  select app_private.ist(a.created_at), sum(a.amount)
  from public.savings_allocations a join public.transactions t on t.id = a.transaction_id
  where a.user_id = u and a.goal_id is not null and t.type in ('allocation', 'reallocation')
    and (t.meta ->> 'reason') is distinct from 'archive'
  group by 1
$$;

-- Consecutive saving days ending today, or yesterday if today has no savings yet.
create function app_private.current_streak(u uuid) returns integer
language sql stable set search_path = '' as $$
  with d as (select day from app_private.savings_by_day(u) where net > 0),
       r as (select day, day - (row_number() over (order by day))::int as run from d),
       latest as (select day, run from r order by day desc limit 1)
  select coalesce((
    select count(*)::int from r, latest
    where r.run = latest.run and latest.day >= app_private.ist(now()) - 1), 0)
$$;

create function app_private.evaluate_challenges(u uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare r record; p int; got int; done jsonb := '[]'::jsonb;
begin
  for r in
    select uc.id as uc_id, uc.joined_at, uc.deadline, c.* from public.user_challenges uc
    join public.saving_challenges c on c.id = uc.challenge_id
    where uc.user_id = u and uc.status = 'active' order by uc.joined_at
  loop
    p := case r.kind
      when 'daily_amount' then (
        select count(*) from app_private.savings_by_day(u) s
        where s.day >= app_private.ist(r.joined_at) and s.net >= r.min_amount)
      when 'weekly_amount' then (
        select count(*) from (
          select (s.day - app_private.ist(r.joined_at)) / 7 from app_private.savings_by_day(u) s
          where s.day >= app_private.ist(r.joined_at) group by 1 having sum(s.net) >= r.min_amount) w)
      when 'streak' then app_private.current_streak(u)
      when 'goal_percent' then (
        select coalesce(max(floor(saved_amount * 100 / target_amount)), 0) from public.savings_goals
        where user_id = u and status <> 'archived')
      when 'complete_goal' then (
        select count(*) from public.savings_goals
        where user_id = u and status = 'completed' and not completed_early and completed_at >= r.joined_at)
      when 'goal_count' then (
        select count(*) from public.savings_goals where user_id = u and status in ('active', 'paused') and saved_amount > 0)
    end;
    p := least(p, r.target);

    if p >= r.target then
      got := app_private.award_coins(u, r.reward_coins, 'challenge', 'Challenge completed: ' || r.title, 'challenge:' || r.uc_id);
      update public.user_challenges set status = 'completed', progress = p, completed_at = now(), coins_awarded = got
      where id = r.uc_id;
      perform app_private.notify(u, 'rewards', 'Challenge completed', r.title || '. ' || got || ' DreamCoins added.',
        '/challenges', 'challenge:' || r.uc_id);
      done := done || jsonb_build_object('title', r.title, 'coins', got);
    elsif r.deadline < now() then
      update public.user_challenges set status = 'expired', progress = p where id = r.uc_id;
    else
      update public.user_challenges set progress = p where id = r.uc_id and progress <> p;
    end if;
  end loop;
  return done;
end $$;

-- Milestones -----------------------------------------------------------------

create function app_private.voucher_category(goal_category text) returns text
language sql immutable set search_path = '' as $$
  select case goal_category when 'Gaming' then 'Gaming' when 'Technology' then 'Electronics' when 'Travel' then 'Travel'
    when 'Vehicle' then 'Travel' when 'Shopping' then 'Fashion' else 'Shopping' end
$$;

create function app_private.grant_voucher(u uuid, r public.rewards, src text, label text, g uuid default null,
  tx uuid default null, k text default null, ts timestamptz default now()) returns uuid
language sql set search_path = '' as $$
  insert into public.reward_redemptions
    (user_id, reward_id, source, source_label, goal_id, transaction_id, status, client_key, expires_at, created_at)
  values (u, r.id, src, label, g, tx, 'available', k, ts + make_interval(days => r.valid_days), ts)
  on conflict (user_id, client_key) do nothing returning id
$$;

-- Issues every milestone the pocket has reached and not been rewarded for. unique (goal_id, percent) makes it once only.
create function app_private.check_milestones(u uuid, g uuid, ts timestamptz default now()) returns jsonb
language plpgsql set search_path = '' as $$
declare goal public.savings_goals; m record; v public.rewards; claim uuid; got int; red uuid; hit jsonb := '[]'::jsonb;
begin
  select * into goal from public.savings_goals where id = g and user_id = u;
  for m in
    select * from public.milestone_rules
    where enabled and percent <= goal.saved_amount * 100 / goal.target_amount order by percent
  loop
    insert into public.milestone_claims (user_id, goal_id, percent, created_at) values (u, g, m.percent, ts)
    on conflict (goal_id, percent) do nothing returning id into claim;
    continue when claim is null;

    got := app_private.award_coins(u, m.coins, 'milestone', goal.name || ' reached ' || m.percent || '%',
      'milestone:' || g || ':' || m.percent, g, ts);
    red := null;
    v := null;
    if m.grants_voucher then
      select * into v from public.rewards
      where active and unlock = 'milestone' and (not plus_only or app_private.is_plus(u))
      order by (category = app_private.voucher_category(goal.category)) desc, plus_only desc, created_at, slug limit 1;
      if found then
        red := app_private.grant_voucher(u, v, 'milestone', goal.name || ' reached ' || m.percent || '%', g, null,
          'milestone:' || g || ':' || m.percent, ts);
      end if;
    end if;
    update public.milestone_claims set coins = got, redemption_id = red where id = claim;
    perform app_private.notify(u, 'rewards',
      goal.name || case when m.percent = 100 then ' is fully funded' else ' reached ' || m.percent || '%' end,
      got || ' DreamCoins added' || case when red is not null then ' and a ' || v.merchant || ' voucher is ready to claim.' else '.' end,
      '/pockets/' || g, 'milestone:' || g || ':' || m.percent, ts);
    hit := hit || jsonb_build_object('percent', m.percent, 'title', m.title, 'goal', goal.name, 'coins', got,
      'voucher', case when red is not null then v.name end);
  end loop;
  return hit;
end $$;

-- Runs after money goes into a pocket. Returns what was unlocked, for the reward notice.
create function app_private.after_saving(u uuid, g uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare s int; every int := app_private.setting('streak_bonus_days'); bonus int := 0; ms jsonb; ch jsonb;
begin
  ms := app_private.check_milestones(u, g);
  s := app_private.current_streak(u);
  if every > 0 and s > 0 and s % every = 0 then
    bonus := app_private.award_coins(u, app_private.setting('streak_bonus_coins'), 'streak', s || '-day saving streak',
      'streak:' || app_private.ist(now()));
    if bonus > 0 then
      perform app_private.notify(u, 'rewards', s || '-day saving streak', bonus || ' DreamCoins added.', '/coins',
        'streak:' || app_private.ist(now()));
    end if;
  end if;
  ch := app_private.evaluate_challenges(u);
  return jsonb_build_object('milestones', ms, 'challenges', ch, 'streak', s, 'streak_bonus', bonus);
end $$;

create function app_private.assert_goal_slot(u uuid) returns void
language plpgsql set search_path = '' as $$
declare lim int := (app_private.current_plan(u)).goal_limit; n int;
begin
  select count(*) into n from public.savings_goals where user_id = u and status in ('active', 'paused');
  if lim is not null and n >= lim then
    perform app_private.fail(format('The Free plan includes %s active %s. Upgrade to Plus, or complete or archive a pocket first.',
      lim, case when lim = 1 then 'pocket' else 'pockets' end), 'GOAL_LIMIT');
  end if;
end $$;

-- Unallocated -> pocket
create function app_private.do_allocate(u uuid, g uuid, amt numeric, k text, descr text default null,
  ts timestamptz default now(), m jsonb default '{}'::jsonb) returns uuid
language plpgsql set search_path = '' as $$
declare goal public.savings_goals := app_private.own_goal(u, g); w public.wallets; tx uuid; gap numeric;
begin
  perform app_private.check_amount(amt);
  if goal.status = 'paused' then perform app_private.fail('Resume ' || goal.name || ' before adding savings.', 'PAUSED'); end if;
  if goal.status <> 'active' then perform app_private.fail(goal.name || ' is ' || goal.status || ' and cannot take new savings.', 'CLOSED'); end if;
  gap := goal.target_amount - goal.saved_amount;
  if gap <= 0 then perform app_private.fail(goal.name || ' is already fully funded.', 'FUNDED'); end if;
  if amt > gap then perform app_private.fail(goal.name || ' only needs ' || app_private.rupees(gap) || ' more.', 'OVER_TARGET'); end if;
  select * into w from public.wallets where user_id = u;
  if amt > w.unallocated then
    perform app_private.fail('You have ' || app_private.rupees(w.unallocated) || ' unallocated. Add money or enter a smaller amount.', 'INSUFFICIENT');
  end if;
  tx := app_private.new_tx(u, 'allocation', 'success', amt, coalesce(descr, 'Saved to ' || goal.name), k, g, null, null, null, m, ts);
  perform app_private.post(u, tx, null, -amt, ts);
  perform app_private.post(u, tx, g, amt, ts);
  return tx;
end $$;

create function app_private.do_goal_status(u uuid, g uuid, st text) returns jsonb
language plpgsql set search_path = '' as $$
declare goal public.savings_goals; tx uuid; ev jsonb;
begin
  perform app_private.lock_wallet(u);
  goal := app_private.own_goal(u, g);
  if goal.status = st then return jsonb_build_object('goal_id', g); end if;

  if st = 'paused' then
    if goal.status <> 'active' then perform app_private.fail('Only active pockets can be paused.', 'STATE'); end if;
    update public.savings_goals set status = 'paused' where id = g;
  elsif st = 'active' then
    if goal.status = 'completed' then perform app_private.fail('Completed pockets cannot be reopened.', 'STATE'); end if;
    if goal.status = 'archived' then perform app_private.assert_goal_slot(u); end if;
    update public.savings_goals set status = 'active', archived_at = null where id = g;
  elsif st = 'completed' then
    if goal.status = 'archived' then perform app_private.fail('Restore this pocket before completing it.', 'STATE'); end if;
    update public.savings_goals set status = 'completed', completed_at = now(),
      completed_early = not exists (select 1 from public.milestone_claims where goal_id = g and percent = 100)
                        and saved_amount < target_amount
    where id = g;
    update public.auto_save_rules set active = false where goal_id = g;
    perform app_private.notify(u, 'savings', goal.name || ' completed', 'The money stays in the pocket until you spend or move it.', '/pockets/' || g);
    ev := app_private.evaluate_challenges(u);
  elsif st = 'archived' then
    if goal.saved_amount > 0 then
      tx := app_private.new_tx(u, 'reallocation', 'success', goal.saved_amount, goal.name || ' archived, money returned', 
        'archive:' || gen_random_uuid(), g, null, null, null, '{"reason": "archive"}');
      perform app_private.post(u, tx, g, -goal.saved_amount);
      perform app_private.post(u, tx, null, goal.saved_amount);
    end if;
    update public.savings_goals set status = 'archived', archived_at = now() where id = g;
    update public.auto_save_rules set active = false where goal_id = g;
  else
    perform app_private.fail('Unknown pocket status.', 'STATE');
  end if;
  return jsonb_build_object('goal_id', g, 'transaction_id', tx,
    'events', jsonb_build_object('milestones', '[]'::jsonb, 'challenges', coalesce(ev, '[]'::jsonb)));
end $$;

-- Payments -----------------------------------------------------------------

-- What an activated offer is worth for this bill. reason explains a zero.
-- A pending payment holds one use of its offer until it succeeds or fails, so payments cannot be stacked up past the
-- limit and settled later. `settling` is the payment being settled, which must not count against itself.
create function app_private.offer_benefit(u uuid, o public.merchant_offers, bill numeric, settling uuid default null)
returns table (cashback numeric, discount numeric, reason text)
language plpgsql stable set search_path = '' as $$
declare v numeric; used int;
begin
  cashback := 0; discount := 0; reason := '';
  select count(*) into used from public.transactions
  where user_id = u and type = 'payment' and status in ('success', 'pending') and (meta ->> 'offer_id') = o.id::text
    and id is distinct from settling;
  if not o.active or o.expires_at < now() then reason := 'This offer has ended.';
  elsif o.plus_only and not app_private.is_plus(u) then reason := 'This offer is for Plus members.';
  elsif not exists (select 1 from public.offer_activations where user_id = u and offer_id = o.id) then reason := 'Activate this offer first.';
  elsif used >= o.uses_per_user then reason := 'You have used this offer ' || used || ' times, which is the limit.';
  elsif bill < o.min_spend then reason := 'Spend at least ' || app_private.rupees(o.min_spend) || ' to qualify.';
  else
    v := case when o.kind = 'cashback_flat' then o.flat_amount else round(bill * o.percent / 100, 2) end;
    if o.max_benefit > 0 then v := least(v, o.max_benefit); end if;
    if o.kind = 'discount_percent' then discount := v; else cashback := v; end if;
  end if;
  return next;
end $$;

-- Turns an unsettled payment into a successful one, or marks it failed if the pocket can no longer cover it.
create function app_private.settle_payment(u uuid, tx uuid) returns jsonb
language plpgsql set search_path = '' as $$
declare t public.transactions; o public.merchant_offers; b record; avail numeric; src text; cb numeric := 0; got int := 0;
  v public.rewards; voucher text;
begin
  select * into t from public.transactions where id = tx and user_id = u for update;
  if t.goal_id is null then
    select unallocated, 'Unallocated' into avail, src from public.wallets where user_id = u;
  else
    select saved_amount, name into avail, src from public.savings_goals where id = t.goal_id;
  end if;
  if avail < t.amount then
    update public.transactions set status = 'failed',
      meta = meta || jsonb_build_object('failure', src || ' has ' || app_private.rupees(avail) || ', which does not cover this payment.')
    where id = tx;
    return jsonb_build_object('transaction_id', tx, 'status', 'failed');
  end if;

  perform app_private.post(u, tx, t.goal_id, -t.amount);

  if t.meta ->> 'offer_id' is not null then
    select * into o from public.merchant_offers where id = (t.meta ->> 'offer_id')::uuid;
    if found then
      select * into b from app_private.offer_benefit(u, o, (t.meta ->> 'bill')::numeric, tx);
      cb := b.cashback;
      if cb > 0 then
        insert into public.cashback_records (user_id, transaction_id, offer_id, merchant, amount, due_at)
        values (u, tx, o.id, t.merchant, cb, now() + make_interval(hours => app_private.setting('cashback_confirm_hours')::int));
      end if;
      if b.reason = '' and o.bonus_reward_id is not null then
        select * into v from public.rewards where id = o.bonus_reward_id and active;
        if found and app_private.grant_voucher(u, v, 'purchase', 'Purchase at ' || t.merchant, null, tx,
          'offer-bonus:' || o.id) is not null then voucher := v.name; end if;
      end if;
    end if;
  end if;

  got := app_private.award_coins(u, t.amount / 100 * app_private.setting('purchase_coins_per_100'), 'purchase',
    'Purchase at ' || t.merchant, 'purchase:' || tx);
  update public.transactions set status = 'success',
    meta = meta || jsonb_build_object('cashback', cb, 'coins', got, 'balance_after', avail - t.amount) where id = tx;
  perform app_private.notify(u, 'payments', 'Paid ' || app_private.rupees(t.amount) || ' to ' || t.merchant,
    'From ' || src || '. Demo payment, no real money moved.', '/history?tx=' || tx, 'paid:' || tx);
  return jsonb_build_object('transaction_id', tx, 'status', 'success', 'cashback', cb, 'coins', got, 'voucher', voucher);
end $$;

create function app_private.do_resolve_cashback(u uuid, c uuid, ok boolean, why text default '') returns void
language plpgsql set search_path = '' as $$
declare r public.cashback_records; tx uuid;
begin
  select * into r from public.cashback_records where id = c and user_id = u and status = 'pending' for update;
  if not found then perform app_private.fail('This cashback has already been settled.', 'STATE'); end if;
  if ok then
    tx := app_private.new_tx(u, 'cashback', 'success', r.amount, 'Cashback from ' || r.merchant, 'cashback:' || c, null, null,
      r.merchant, r.transaction_id);
    perform app_private.post(u, tx, null, r.amount);
    update public.cashback_records set status = 'confirmed', resolved_at = now() where id = c;
    perform app_private.notify(u, 'payments', app_private.rupees(r.amount) || ' demo cashback confirmed',
      'Added to Unallocated from your ' || r.merchant || ' purchase.', '/cashback', 'cashback:' || c);
  else
    update public.cashback_records set status = 'rejected', resolved_at = now(), reason = why where id = c;
    perform app_private.notify(u, 'payments', 'Cashback from ' || r.merchant || ' was rejected', why, '/cashback', 'cashback:' || c);
  end if;
end $$;

-- Time-based work ------------------------------------------------------------

create function app_private.next_run(ts timestamptz, freq text) returns timestamptz
language sql immutable set search_path = '' as $$
  select ts + case freq when 'daily' then interval '1 day' when 'weekly' then interval '7 days' else interval '1 month' end
$$;

create function app_private.run_auto_rule(u uuid, r public.auto_save_rules, ts timestamptz, k text) returns boolean
language plpgsql set search_path = '' as $$
declare goal public.savings_goals; amt numeric; free numeric;
begin
  select * into goal from public.savings_goals where id = r.goal_id;
  select unallocated into free from public.wallets where user_id = u;
  amt := least(r.amount, goal.target_amount - goal.saved_amount);
  if goal.status <> 'active' or amt <= 0 then return false; end if;
  if free < amt then
    perform app_private.notify(u, 'savings', 'Auto Save skipped for ' || goal.name,
      'It needs ' || app_private.rupees(amt) || ' and you have ' || app_private.rupees(free) || ' unallocated.', '/pockets/' || goal.id,
      'auto-skip:' || r.id || ':' || app_private.ist(ts));
    return false;
  end if;
  perform app_private.do_allocate(u, r.goal_id, amt, k, 'Auto Save to ' || goal.name, ts, '{"auto": true}');
  update public.auto_save_rules set last_run_at = ts where id = r.id;
  return true;
end $$;

create function app_private.process_due(u uuid) returns void
language plpgsql set search_path = '' as $$
declare r record; rule public.auto_save_rules; i int; s int;
begin
  for r in select id from public.cashback_records where user_id = u and status = 'pending' and due_at <= now() loop
    perform app_private.do_resolve_cashback(u, r.id, true);
  end loop;

  for r in select s2.*, p.name, p.price as current_price from public.subscriptions s2
    join public.subscription_plans p on p.code = s2.plan_code
    where s2.user_id = u and s2.status in ('active', 'cancelling') and s2.renews_at <= now()
  loop
    if r.status = 'cancelling' then
      update public.subscriptions set status = 'expired', ended_at = renews_at where id = r.id;
      perform app_private.notify(u, 'account', r.name || ' has ended', 'You are on the Free plan. Your existing pockets are safe.', '/plus', 'sub-end:' || r.id);
    else
      update public.subscriptions set renews_at = now() + interval '1 month', price = r.current_price where id = r.id;
      perform app_private.new_tx(u, 'subscription', 'success', r.current_price, r.name || ' renewed',
        'sub:' || r.id || ':' || r.renews_at, null, null, null, null, '{"off_wallet": true}');
    end if;
  end loop;

  for rule in select * from public.auto_save_rules where user_id = u and active and next_run_at <= now() loop
    i := 0;
    while rule.next_run_at <= now() and i < 31 loop
      if app_private.run_auto_rule(u, rule, rule.next_run_at, 'auto:' || rule.id || ':' || rule.next_run_at) then
        perform app_private.after_saving(u, rule.goal_id);
      end if;
      rule.next_run_at := app_private.next_run(rule.next_run_at, rule.frequency);
      i := i + 1;
    end loop;
    if rule.next_run_at <= now() then rule.next_run_at := app_private.next_run(now(), rule.frequency); end if;
    update public.auto_save_rules set next_run_at = rule.next_run_at where id = rule.id;
  end loop;

  update public.reward_redemptions set status = 'expired'
  where user_id = u and status in ('available', 'claimed') and expires_at <= now();
  perform app_private.evaluate_challenges(u);

  s := app_private.current_streak(u);
  if s >= 2 and not exists (select 1 from app_private.savings_by_day(u) where day = app_private.ist(now()) and net > 0) then
    perform app_private.notify(u, 'reminders', 'Keep your ' || s || '-day streak going', 'Save any amount today to reach ' || (s + 1) || ' days.',
      '/pockets', 'streak-reminder:' || app_private.ist(now()));
  end if;
end $$;

-- Accounts -------------------------------------------------------------------

create function app_private.open_account(u uuid, mail text, name text, demo boolean) returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.users (id, email, is_demo) values (u, mail, demo);
  insert into public.profiles (user_id, full_name) values (u, left(coalesce(nullif(trim(name), ''), 'DreamPocket user'), 80));
  insert into public.wallets (user_id) values (u);
  perform app_private.award_coins(u, app_private.setting('welcome_coins'), 'welcome', 'Welcome to DreamPocket', 'welcome');
  perform app_private.notify(u, 'account', 'Welcome to DreamPocket',
    'Add demo money, then create your first pocket. Nothing here uses real funds.', '/home', 'welcome');
end $$;

-- API: reading ----------------------------------------------------------------

create function public.get_me() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', u.id, 'email', u.email, 'role', u.role, 'is_demo', u.is_demo)
  from public.users u where u.id = (select auth.uid())
$$;

-- Runs anything that fell due since the last visit. Safe to call as often as you like.
create function public.sync_account() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  perform app_private.lock_wallet(u);
  perform app_private.process_due(u);
end $$;

-- Runs with the caller's own privileges, so row-level security applies to every table it reads.
create function public.get_snapshot() returns jsonb
language sql stable set search_path = '' as $$
  with me as (select auth.uid() as id)
  select jsonb_build_object(
    'user', (select to_jsonb(u) from public.users u, me where u.id = me.id),
    'profile', (select to_jsonb(p) from public.profiles p, me where p.user_id = me.id),
    'wallet', (select to_jsonb(w) from public.wallets w, me where w.user_id = me.id),
    'streak', (select app_private.current_streak(me.id) from me),
    'coins', (select coalesce(sum(d.amount), 0) from public.dreamcoins_ledger d, me where d.user_id = me.id),
    'goals', (select coalesce(jsonb_agg(to_jsonb(g) order by g.created_at), '[]') from public.savings_goals g, me where g.user_id = me.id),
    'transactions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]') from (
      select t.* from public.transactions t, me where t.user_id = me.id order by t.created_at desc limit 500) t),
    'entries', (select coalesce(jsonb_agg(to_jsonb(a) order by a.id desc), '[]') from (
      select a.* from public.savings_allocations a, me where a.user_id = me.id order by a.id desc limit 1500) a),
    'auto_rules', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.auto_save_rules r, me where r.user_id = me.id),
    'subscription', (select to_jsonb(s) from public.subscriptions s, me where s.user_id = me.id order by s.started_at desc limit 1),
    'coin_entries', (select coalesce(jsonb_agg(to_jsonb(d) order by d.created_at desc, d.id desc), '[]') from (
      select d.* from public.dreamcoins_ledger d, me where d.user_id = me.id order by d.created_at desc, d.id desc limit 300) d),
    'redemptions', (select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]') from public.reward_redemptions r, me where r.user_id = me.id),
    'milestone_claims', (select coalesce(jsonb_agg(to_jsonb(m) order by m.percent), '[]') from public.milestone_claims m, me where m.user_id = me.id),
    'activations', (select coalesce(jsonb_agg(a.offer_id), '[]') from public.offer_activations a, me where a.user_id = me.id),
    'cashback', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at desc), '[]') from public.cashback_records c, me where c.user_id = me.id),
    'user_challenges', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.user_challenges c, me where c.user_id = me.id),
    'notifications', (select coalesce(jsonb_agg(to_jsonb(n) order by n.created_at desc), '[]') from (
      select n.* from public.notifications n, me where n.user_id = me.id order by n.created_at desc limit 60) n),
    'rewards', (select coalesce(jsonb_agg(to_jsonb(r) order by r.coin_cost, r.name), '[]') from public.rewards r),
    'offers', (select coalesce(jsonb_agg(to_jsonb(o) order by o.created_at, o.merchant), '[]') from public.merchant_offers o),
    'challenges', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at, c.reward_coins), '[]') from public.saving_challenges c),
    'milestone_rules', (select coalesce(jsonb_agg(to_jsonb(m) order by m.percent), '[]') from public.milestone_rules m),
    'plans', (select coalesce(jsonb_agg(to_jsonb(p) order by p.price), '[]') from public.subscription_plans p),
    'settings', (select coalesce(jsonb_object_agg(s.key, s.value), '{}') from public.app_settings s)
  )
$$;

-- API: wallet and pockets --------------------------------------------------------

create function public.add_money(p_amount numeric, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); tx uuid;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  select id into tx from public.transactions where user_id = u and idempotency_key = p_key;
  if found then return jsonb_build_object('transaction_id', tx, 'duplicate', true); end if;
  perform app_private.check_amount(p_amount);
  if p_amount > app_private.setting('max_top_up') then
    perform app_private.fail('You can add up to ' || app_private.rupees(app_private.setting('max_top_up')) || ' at a time in the demo.', 'AMOUNT');
  end if;
  tx := app_private.new_tx(u, 'deposit', 'success', p_amount, 'Demo money added', p_key);
  perform app_private.post(u, tx, null, p_amount);
  return jsonb_build_object('transaction_id', tx);
end $$;

create function public.allocate(p_goal uuid, p_amount numeric, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); tx uuid;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  select id into tx from public.transactions where user_id = u and idempotency_key = p_key;
  if found then return jsonb_build_object('transaction_id', tx, 'duplicate', true); end if;
  tx := app_private.do_allocate(u, p_goal, p_amount, p_key);
  return jsonb_build_object('transaction_id', tx, 'goal_id', p_goal, 'events', app_private.after_saving(u, p_goal));
end $$;

-- Moves money out of a pocket, into another pocket or back to Unallocated (p_to null).
create function public.reallocate(p_from uuid, p_to uuid, p_amount numeric, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); tx uuid; a public.savings_goals; b public.savings_goals; ev jsonb;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  select id into tx from public.transactions where user_id = u and idempotency_key = p_key;
  if found then return jsonb_build_object('transaction_id', tx, 'duplicate', true); end if;
  perform app_private.check_amount(p_amount);
  if p_from is not distinct from p_to then perform app_private.fail('Choose a different pocket to move money to.', 'SAME'); end if;
  a := app_private.own_goal(u, p_from);
  if p_amount > a.saved_amount then
    perform app_private.fail(a.name || ' has ' || app_private.rupees(a.saved_amount) || '. Enter a smaller amount.', 'INSUFFICIENT');
  end if;
  if p_to is not null then
    b := app_private.own_goal(u, p_to);
    if b.status <> 'active' then perform app_private.fail(b.name || ' is ' || b.status || ' and cannot take new savings.', 'CLOSED'); end if;
    if p_amount > b.target_amount - b.saved_amount then
      perform app_private.fail(b.name || ' only needs ' || app_private.rupees(b.target_amount - b.saved_amount) || ' more.', 'OVER_TARGET');
    end if;
  end if;
  tx := app_private.new_tx(u, 'reallocation', 'success', p_amount,
    'Moved from ' || a.name || ' to ' || coalesce(b.name, 'Unallocated'), p_key, p_from, p_to);
  perform app_private.post(u, tx, p_from, -p_amount);
  perform app_private.post(u, tx, p_to, p_amount);
  if p_to is not null then
    ev := jsonb_build_object('milestones', app_private.check_milestones(u, p_to), 'challenges', app_private.evaluate_challenges(u));
  end if;
  return jsonb_build_object('transaction_id', tx, 'events', ev);
end $$;

create function app_private.check_goal_fields(u uuid, p_name text, p_target numeric, p_date date, p_theme text, old_theme text, old_date date)
returns void language plpgsql set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 60 then perform app_private.fail('Give the pocket a name of up to 60 characters.', 'NAME'); end if;
  perform app_private.check_amount(p_target);
  if p_target < app_private.setting('min_goal_target') then
    perform app_private.fail('Set a target of at least ' || app_private.rupees(app_private.setting('min_goal_target')) || '.', 'TARGET');
  end if;
  if p_date is null or (p_date <= app_private.ist(now()) and p_date is distinct from old_date) then
    perform app_private.fail('Choose a target date after today.', 'DATE');
  end if;
  if p_theme <> 'emerald' and p_theme is distinct from old_theme and not app_private.is_plus(u) then
    perform app_private.fail('Custom pocket themes are part of DreamPocket Plus.', 'PLUS_ONLY');
  end if;
end $$;

create function public.create_goal(p_name text, p_target numeric, p_category text, p_description text, p_target_date date,
  p_cover text, p_cover_image text, p_theme text, p_initial numeric, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); g uuid; tx uuid; ev jsonb;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  select id into g from public.savings_goals where user_id = u and client_key = p_key;
  if found then return jsonb_build_object('goal_id', g, 'duplicate', true); end if;
  perform app_private.assert_goal_slot(u);
  perform app_private.check_goal_fields(u, p_name, p_target, p_target_date, p_theme, null, null);
  insert into public.savings_goals (user_id, name, target_amount, category, description, target_date, cover, cover_image, theme, client_key)
  values (u, trim(p_name), p_target, p_category, trim(coalesce(p_description, '')), p_target_date, p_cover, p_cover_image, p_theme, p_key)
  returning id into g;
  if coalesce(p_initial, 0) <> 0 then
    tx := app_private.do_allocate(u, g, p_initial, p_key || ':initial');
    ev := app_private.after_saving(u, g);
  else
    ev := jsonb_build_object('milestones', '[]'::jsonb, 'challenges', app_private.evaluate_challenges(u));
  end if;
  return jsonb_build_object('goal_id', g, 'transaction_id', tx, 'events', ev);
end $$;

create function app_private.do_update_goal(u uuid, g uuid, p_name text, p_target numeric, p_category text, p_description text,
  p_target_date date, p_cover text, p_cover_image text, p_theme text) returns void
language plpgsql set search_path = '' as $$
declare goal public.savings_goals := app_private.own_goal(u, g);
begin
  if goal.status = 'archived' then perform app_private.fail('Restore this pocket before editing it.', 'STATE'); end if;
  perform app_private.check_goal_fields(u, p_name, p_target, p_target_date, p_theme, goal.theme, goal.target_date);
  if p_target < goal.saved_amount then
    perform app_private.fail('The target cannot be below the ' || app_private.rupees(goal.saved_amount) || ' already saved.', 'TARGET');
  end if;
  update public.savings_goals set name = trim(p_name), target_amount = p_target, category = p_category,
    description = trim(coalesce(p_description, '')), target_date = p_target_date, cover = p_cover, cover_image = p_cover_image, theme = p_theme
  where id = g;
end $$;

create function public.update_goal(p_goal uuid, p_name text, p_target numeric, p_category text, p_description text, p_target_date date,
  p_cover text, p_cover_image text, p_theme text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  perform app_private.lock_wallet(u);
  perform app_private.do_update_goal(u, p_goal, p_name, p_target, p_category, p_description, p_target_date, p_cover, p_cover_image, p_theme);
  return jsonb_build_object('goal_id', p_goal);
end $$;

create function public.set_goal_status(p_goal uuid, p_status text) returns jsonb
language sql security definer set search_path = '' as $$ select app_private.do_goal_status(app_private.uid(), p_goal, p_status) $$;

create function public.save_auto_rule(p_goal uuid, p_amount numeric, p_frequency text, p_active boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); goal public.savings_goals; rid uuid;
begin
  perform app_private.lock_wallet(u);
  goal := app_private.own_goal(u, p_goal);
  perform app_private.check_amount(p_amount);
  if p_active and goal.status <> 'active' then perform app_private.fail(goal.name || ' is ' || goal.status || '. Choose an active pocket.', 'CLOSED'); end if;
  if p_frequency not in ('daily', 'weekly', 'monthly') then perform app_private.fail('Choose daily, weekly or monthly.', 'FREQUENCY'); end if;
  insert into public.auto_save_rules (user_id, goal_id, amount, frequency, active, next_run_at)
  values (u, p_goal, p_amount, p_frequency, p_active, app_private.next_run(now(), p_frequency))
  on conflict (user_id, goal_id) do update set amount = excluded.amount, active = excluded.active, frequency = excluded.frequency,
    next_run_at = case when public.auto_save_rules.frequency = excluded.frequency and public.auto_save_rules.active
                       then public.auto_save_rules.next_run_at else excluded.next_run_at end
  returning id into rid;
  return jsonb_build_object('rule_id', rid);
end $$;

create function public.delete_auto_rule(p_rule uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.auto_save_rules where id = p_rule and user_id = app_private.uid()
$$;

-- Demo control: runs a rule now instead of waiting for its next date.
create function public.run_auto_rule(p_rule uuid, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); r public.auto_save_rules;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  if exists (select 1 from public.transactions where user_id = u and idempotency_key = p_key) then return jsonb_build_object('duplicate', true); end if;
  select * into r from public.auto_save_rules where id = p_rule and user_id = u;
  if not found then perform app_private.fail('That Auto Save plan does not exist.', 'NOT_FOUND'); end if;
  if not app_private.run_auto_rule(u, r, now(), p_key) then
    perform app_private.fail('Auto Save could not run. Check your Unallocated balance and that the pocket is active and not fully funded.', 'SKIPPED');
  end if;
  return jsonb_build_object('goal_id', r.goal_id, 'events', app_private.after_saving(u, r.goal_id));
end $$;

-- API: payments ------------------------------------------------------------------

create function public.pay(p_merchant text, p_category text, p_amount numeric, p_goal uuid, p_offer uuid, p_outcome text, p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); tx uuid; st text; avail numeric; src text; o public.merchant_offers; b record; due numeric := p_amount;
  goal public.savings_goals; m jsonb;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  select id, status into tx, st from public.transactions where user_id = u and idempotency_key = p_key;
  if found then return jsonb_build_object('transaction_id', tx, 'status', st, 'duplicate', true); end if;
  perform app_private.check_amount(p_amount);
  if char_length(trim(coalesce(p_merchant, ''))) not between 1 and 60 then perform app_private.fail('Choose a merchant.', 'MERCHANT'); end if;
  if p_outcome not in ('success', 'pending', 'failed') then perform app_private.fail('Unknown payment outcome.', 'OUTCOME'); end if;
  if p_goal is null then
    select unallocated, 'Unallocated' into avail, src from public.wallets where user_id = u;
  else
    goal := app_private.own_goal(u, p_goal);
    if goal.status = 'archived' then perform app_private.fail(goal.name || ' is archived. Choose another pocket.', 'CLOSED'); end if;
    avail := goal.saved_amount; src := goal.name;
  end if;
  m := jsonb_build_object('bill', p_amount, 'discount', 0, 'category', p_category);
  if p_offer is not null then
    select * into o from public.merchant_offers where id = p_offer and merchant = p_merchant;
    if not found then perform app_private.fail('That offer is not valid at this merchant.', 'OFFER'); end if;
    select * into b from app_private.offer_benefit(u, o, p_amount);
    if b.reason = '' then
      due := p_amount - b.discount;
      m := m || jsonb_build_object('offer_id', o.id, 'discount', b.discount, 'expected_cashback', b.cashback);
    end if;
  end if;
  if due > avail then
    perform app_private.fail(src || ' has ' || app_private.rupees(avail) || '. Choose another pocket or a smaller amount.', 'INSUFFICIENT');
  end if;
  tx := app_private.new_tx(u, 'payment', 'pending', due, 'Paid to ' || trim(p_merchant), p_key, p_goal, null, trim(p_merchant), null, m);
  if p_outcome = 'success' then return app_private.settle_payment(u, tx); end if;
  if p_outcome = 'failed' then
    update public.transactions set status = 'failed', meta = meta || '{"failure": "Declined by the simulator. No money left your pocket."}' where id = tx;
    perform app_private.notify(u, 'payments', 'Payment to ' || trim(p_merchant) || ' failed', 'No money left ' || src || '.', '/history?tx=' || tx);
  end if;
  return jsonb_build_object('transaction_id', tx, 'status', p_outcome, 'cashback', 0, 'coins', 0);
end $$;

create function public.resolve_payment(p_tx uuid, p_success boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); t public.transactions;
begin
  perform app_private.lock_wallet(u);
  select * into t from public.transactions where id = p_tx and user_id = u and type = 'payment';
  if not found then perform app_private.fail('That payment does not exist.', 'NOT_FOUND'); end if;
  if t.status <> 'pending' then perform app_private.fail('This payment is already settled.', 'STATE'); end if;
  if p_success then return app_private.settle_payment(u, p_tx); end if;
  update public.transactions set status = 'failed', meta = meta || '{"failure": "Declined by the simulator. No money left your pocket."}' where id = p_tx;
  return jsonb_build_object('transaction_id', p_tx, 'status', 'failed');
end $$;

-- Returns the money to the pocket that paid. Cashback already credited is taken back, from Unallocated first and
-- then from the refunded pocket, so a refund never leaves you with both.
create function public.refund_payment(p_tx uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); w public.wallets; t public.transactions; goal public.savings_goals; dest uuid; tx uuid; rev uuid;
  c public.cashback_records; part numeric; earned int;
begin
  w := app_private.lock_wallet(u);
  select * into t from public.transactions where id = p_tx and user_id = u and type = 'payment';
  if not found then perform app_private.fail('That payment does not exist.', 'NOT_FOUND'); end if;
  if t.status <> 'success' then perform app_private.fail('Only successful payments can be refunded.', 'STATE'); end if;
  dest := t.goal_id;
  if dest is not null then
    select * into goal from public.savings_goals where id = dest;
    if goal.status = 'archived' then dest := null; end if;
  end if;
  tx := app_private.new_tx(u, 'refund', 'success', t.amount, 'Refund from ' || t.merchant, 'refund:' || p_tx, dest, null, t.merchant, p_tx);
  perform app_private.post(u, tx, dest, t.amount);
  update public.transactions set status = 'refunded' where id = p_tx;

  select * into c from public.cashback_records where transaction_id = p_tx;
  if found and c.status = 'pending' then
    update public.cashback_records set status = 'rejected', resolved_at = now(), reason = 'The purchase was refunded.' where id = c.id;
  elsif found and c.status = 'confirmed' then
    if dest is null then
      rev := app_private.new_tx(u, 'cashback_reversal', 'success', c.amount, 'Cashback returned to ' || t.merchant, 'cashback-reversal:' || c.id,
        null, null, t.merchant, p_tx);
      perform app_private.post(u, rev, null, -c.amount);
    else
      part := least(w.unallocated, c.amount);
      rev := app_private.new_tx(u, 'cashback_reversal', 'success', c.amount, 'Cashback returned to ' || t.merchant, 'cashback-reversal:' || c.id,
        case when part < c.amount then dest end, null, t.merchant, p_tx);
      if part > 0 then perform app_private.post(u, rev, null, -part); end if;
      if c.amount - part > 0 then perform app_private.post(u, rev, dest, part - c.amount); end if;
    end if;
    update public.cashback_records set status = 'rejected', resolved_at = now(), reason = 'The purchase was refunded.' where id = c.id;
  end if;

  update public.reward_redemptions set status = 'expired' where transaction_id = p_tx and status in ('available', 'claimed');
  earned := least(coalesce((t.meta ->> 'coins')::int, 0), app_private.coins(u));
  if earned > 0 then
    insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key)
    values (u, -earned, 'reversal', 'Refund from ' || t.merchant, 'refund:' || p_tx) on conflict do nothing;
  end if;
  perform app_private.notify(u, 'payments', app_private.rupees(t.amount) || ' refunded by ' || t.merchant,
    'Returned to ' || case when dest is null then 'Unallocated' else goal.name end || '.', '/history?tx=' || tx, 'refund:' || p_tx);
  return jsonb_build_object('transaction_id', tx, 'status', 'success');
end $$;

create function public.resolve_cashback(p_id uuid, p_confirm boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  perform app_private.lock_wallet(u);
  perform app_private.do_resolve_cashback(u, p_id, p_confirm, 'The merchant did not confirm this purchase (simulated).');
end $$;

-- API: rewards, deals, challenges ----------------------------------------------------

create function public.activate_offer(p_offer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); o public.merchant_offers; got int := 0;
begin
  perform app_private.lock_wallet(u);
  select * into o from public.merchant_offers where id = p_offer;
  if not found or not o.active or o.expires_at < now() then perform app_private.fail('This offer has ended.', 'ENDED'); end if;
  if o.plus_only and not app_private.is_plus(u) then perform app_private.fail('This offer is for DreamPocket Plus members.', 'PLUS_ONLY'); end if;
  insert into public.offer_activations (user_id, offer_id) values (u, p_offer) on conflict do nothing;
  if found then
    got := app_private.award_coins(u, app_private.setting('offer_activation_coins'), 'promotion', 'Activated ' || o.merchant || ' offer', 'activate:' || p_offer);
    perform app_private.notify(u, 'deals', o.merchant || ' offer activated', o.title || '. Pay ' || o.merchant || ' from any pocket to use it.', '/deals/' || p_offer, 'activate:' || p_offer);
  end if;
  return jsonb_build_object('coins', got);
end $$;

-- Swap DreamCoins for a voucher.
create function public.buy_reward(p_reward uuid, p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); r public.rewards; x public.reward_redemptions; have int;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  select * into x from public.reward_redemptions where user_id = u and client_key = p_key;
  if found then return jsonb_build_object('redemption_id', x.id, 'code', x.code, 'duplicate', true); end if;
  select * into r from public.rewards where id = p_reward;
  if not found or not r.active or r.unlock <> 'coins' then perform app_private.fail('This reward is no longer available.', 'ENDED'); end if;
  if r.plus_only and not app_private.is_plus(u) then perform app_private.fail('This voucher is for DreamPocket Plus members.', 'PLUS_ONLY'); end if;
  have := app_private.coins(u);
  if have < r.coin_cost then perform app_private.fail('You need ' || (r.coin_cost - have) || ' more DreamCoins for this voucher.', 'COINS'); end if;
  insert into public.reward_redemptions (user_id, reward_id, source, source_label, status, code, coins_spent, client_key, expires_at, claimed_at)
  values (u, r.id, 'coins', r.coin_cost || ' DreamCoins', 'claimed', app_private.new_code(r.merchant), r.coin_cost, p_key,
    now() + make_interval(days => r.valid_days), now()) returning * into x;
  insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key)
  values (u, -r.coin_cost, 'redemption', r.name, 'redeem:' || x.id);
  perform app_private.new_tx(u, 'reward', 'success', 0, r.name || ' claimed', 'reward:' || x.id, null, null, r.merchant, null,
    jsonb_build_object('coins', -r.coin_cost, 'redemption_id', x.id));
  return jsonb_build_object('redemption_id', x.id, 'code', x.code);
end $$;

-- Claim a voucher that a milestone, purchase or promotion unlocked.
create function public.claim_voucher(p_redemption uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); x public.reward_redemptions; r public.rewards;
begin
  perform app_private.lock_wallet(u);
  select * into x from public.reward_redemptions where id = p_redemption and user_id = u;
  if not found then perform app_private.fail('That voucher does not exist.', 'NOT_FOUND'); end if;
  if x.status in ('claimed', 'redeemed') then return jsonb_build_object('redemption_id', x.id, 'code', x.code, 'duplicate', true); end if;
  if x.status = 'expired' or x.expires_at <= now() then perform app_private.fail('This voucher has expired.', 'EXPIRED'); end if;
  select * into r from public.rewards where id = x.reward_id;
  update public.reward_redemptions set status = 'claimed', claimed_at = now(), code = app_private.new_code(r.merchant)
  where id = x.id returning * into x;
  perform app_private.new_tx(u, 'reward', 'success', 0, r.name || ' claimed', 'reward:' || x.id, x.goal_id, null, r.merchant, null,
    jsonb_build_object('coins', 0, 'redemption_id', x.id));
  return jsonb_build_object('redemption_id', x.id, 'code', x.code);
end $$;

create function public.redeem_voucher(p_redemption uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); x public.reward_redemptions;
begin
  perform app_private.lock_wallet(u);
  select * into x from public.reward_redemptions where id = p_redemption and user_id = u;
  if not found then perform app_private.fail('That voucher does not exist.', 'NOT_FOUND'); end if;
  if x.status = 'redeemed' then return; end if;
  if x.status <> 'claimed' or x.expires_at <= now() then perform app_private.fail('Only claimed vouchers that have not expired can be used.', 'STATE'); end if;
  update public.reward_redemptions set status = 'redeemed', redeemed_at = now() where id = x.id;
end $$;

create function public.join_challenge(p_challenge uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); c public.saving_challenges;
begin
  perform app_private.lock_wallet(u);
  select * into c from public.saving_challenges where id = p_challenge;
  if not found or not c.active then perform app_private.fail('This challenge has ended.', 'ENDED'); end if;
  if c.plus_only and not app_private.is_plus(u) then perform app_private.fail('This challenge is for DreamPocket Plus members.', 'PLUS_ONLY'); end if;
  insert into public.user_challenges (user_id, challenge_id, deadline) values (u, p_challenge, now() + make_interval(days => c.duration_days))
  on conflict (user_id, challenge_id) do update set status = 'active', progress = 0, joined_at = now(), deadline = excluded.deadline
  where public.user_challenges.status = 'expired';
  return jsonb_build_object('events', jsonb_build_object('milestones', '[]'::jsonb, 'challenges', app_private.evaluate_challenges(u)));
end $$;

-- API: membership ------------------------------------------------------------------

create function app_private.do_start_plus(u uuid, k text) returns uuid
language plpgsql set search_path = '' as $$
declare p public.subscription_plans; s uuid;
begin
  select * into p from public.subscription_plans where code = 'plus';
  insert into public.subscriptions (user_id, plan_code, status, price, renews_at) values (u, 'plus', 'active', p.price, now() + interval '1 month')
  returning id into s;
  perform app_private.new_tx(u, 'subscription', 'success', p.price, p.name || ' started', k, null, null, null, null, '{"off_wallet": true}');
  perform app_private.notify(u, 'account', 'Welcome to ' || p.name, 'You can now create unlimited pockets.', '/plus', 'sub-start:' || s);
  return s;
end $$;

create function public.start_plus(p_key text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid(); s public.subscriptions;
begin
  perform app_private.check_key(p_key);
  perform app_private.lock_wallet(u);
  select * into s from public.subscriptions where user_id = u and status in ('active', 'cancelling');
  if found then
    update public.subscriptions set status = 'active' where id = s.id;
    return jsonb_build_object('subscription_id', s.id);
  end if;
  return jsonb_build_object('subscription_id', app_private.do_start_plus(u, p_key));
end $$;

create function public.cancel_plus() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  perform app_private.lock_wallet(u);
  update public.subscriptions set status = 'cancelling' where user_id = u and status = 'active';
  if not found then perform app_private.fail('You have no active Plus membership to cancel.', 'STATE'); end if;
end $$;

-- Demo control: end the membership now, to see how the Free limit treats existing pockets.
create function public.expire_plus() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  perform app_private.lock_wallet(u);
  update public.subscriptions set status = 'cancelling', renews_at = now() where user_id = u and status in ('active', 'cancelling');
  if not found then perform app_private.fail('You have no active Plus membership.', 'STATE'); end if;
  perform app_private.process_due(u);
end $$;

-- API: profile ---------------------------------------------------------------------

create function public.update_profile(p_name text, p_avatar text, p_theme text, p_prefs jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  if char_length(trim(coalesce(p_name, ''))) not between 1 and 80 then perform app_private.fail('Enter a name of up to 80 characters.', 'NAME'); end if;
  update public.profiles set full_name = trim(p_name), avatar_url = p_avatar, theme = p_theme, updated_at = now(),
    notification_prefs = jsonb_build_object(
      'savings', coalesce((p_prefs ->> 'savings')::boolean, true), 'rewards', coalesce((p_prefs ->> 'rewards')::boolean, true),
      'payments', coalesce((p_prefs ->> 'payments')::boolean, true), 'deals', coalesce((p_prefs ->> 'deals')::boolean, true),
      'reminders', coalesce((p_prefs ->> 'reminders')::boolean, true))
  where user_id = u;
end $$;

create function public.mark_notifications_read(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = app_private.uid() and read_at is null and (p_id is null or id = p_id)
$$;

-- API: admin -----------------------------------------------------------------------

create function public.admin_snapshot() returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  perform app_private.require_admin();
  return jsonb_build_object(
    'users', (select coalesce(jsonb_agg(x order by x.created_at), '[]') from (
      select u.id, u.email, u.is_demo, u.created_at, p.full_name, w.balance, w.unallocated,
        (select coalesce(sum(amount), 0) from public.dreamcoins_ledger d where d.user_id = u.id) as coins,
        (select count(*) from public.savings_goals g where g.user_id = u.id and g.status in ('active', 'paused')) as open_goals,
        (select to_jsonb(s) from public.subscriptions s where s.user_id = u.id order by s.started_at desc limit 1) as subscription,
        w.balance = w.unallocated + (select coalesce(sum(saved_amount), 0) from public.savings_goals g where g.user_id = u.id)
          and w.balance = (select coalesce(sum(amount), 0) from public.savings_allocations a where a.user_id = u.id) as balanced
      from public.users u join public.profiles p on p.user_id = u.id join public.wallets w on w.user_id = u.id
      where u.role = 'user') x),
    'goals', (select coalesce(jsonb_agg(to_jsonb(g) - 'cover_image' order by g.created_at desc), '[]') from public.savings_goals g),
    'transactions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]') from (
      select * from public.transactions order by created_at desc limit 1000) t),
    'redemptions', (select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at desc), '[]') from (
      select * from public.reward_redemptions order by created_at desc limit 500) r),
    'cashback', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at desc), '[]') from (
      select * from public.cashback_records order by created_at desc limit 500) c),
    'participation', (select coalesce(jsonb_object_agg(challenge_id, n), '{}') from (
      select challenge_id, jsonb_build_object('joined', count(*), 'completed', count(*) filter (where status = 'completed')) as n
      from public.user_challenges group by 1) c),
    'rewards', (select coalesce(jsonb_agg(to_jsonb(r) order by r.created_at, r.name), '[]') from public.rewards r),
    'offers', (select coalesce(jsonb_agg(to_jsonb(o) order by o.created_at, o.merchant), '[]') from public.merchant_offers o),
    'challenges', (select coalesce(jsonb_agg(to_jsonb(c) order by c.created_at, c.title), '[]') from public.saving_challenges c),
    'milestone_rules', (select coalesce(jsonb_agg(to_jsonb(m) order by m.percent), '[]') from public.milestone_rules m),
    'plans', (select coalesce(jsonb_agg(to_jsonb(p) order by p.price), '[]') from public.subscription_plans p),
    'settings', (select coalesce(jsonb_agg(to_jsonb(s) order by s.label), '[]') from public.app_settings s)
  );
end $$;

create function public.admin_save_milestone(p_percent int, p_title text, p_coins int, p_voucher boolean, p_enabled boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  update public.milestone_rules set title = trim(p_title), coins = p_coins, grants_voucher = p_voucher, enabled = p_enabled where percent = p_percent;
end $$;

create function public.admin_save_setting(p_name text, p_value numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  if p_value is null or p_value < 0 or p_value <> trunc(p_value) then perform app_private.fail('Enter a whole number, 0 or more.', 'VALUE'); end if;
  update public.app_settings set value = p_value where key = p_name;
end $$;

create function public.admin_save_plan(p_code text, p_name text, p_price numeric, p_goal_limit int, p_multiplier numeric, p_features jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  if p_code = 'free' and p_price <> 0 then perform app_private.fail('The Free plan stays at ₹0.', 'PRICE'); end if;
  update public.subscription_plans set name = trim(p_name), price = p_price, goal_limit = p_goal_limit, coin_multiplier = p_multiplier,
    features = p_features, updated_at = now() where code = p_code;
end $$;

create function app_private.slugify(t text) returns text
language sql volatile set search_path = '' as $$
  select left(trim(both '-' from regexp_replace(lower(t), '[^a-z0-9]+', '-', 'g')), 40) || '-' || left(gen_random_uuid()::text, 8)
$$;

create function public.admin_save_offer(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.merchant_offers; rid uuid := nullif(p ->> 'id', '')::uuid;
begin
  perform app_private.require_admin();
  if coalesce(trim(p ->> 'merchant'), '') = '' or coalesce(trim(p ->> 'title'), '') = '' then perform app_private.fail('Enter a merchant and a title.', 'REQUIRED'); end if;
  if p ->> 'kind' = 'cashback_flat' and coalesce((p ->> 'flat_amount')::numeric, 0) <= 0 then perform app_private.fail('Enter a cashback amount above ₹0.', 'VALUE'); end if;
  if p ->> 'kind' <> 'cashback_flat' and coalesce((p ->> 'percent')::numeric, 0) not between 0.01 and 100 then perform app_private.fail('Enter a percentage between 0 and 100.', 'VALUE'); end if;
  r := jsonb_populate_record(null::public.merchant_offers, p);
  if rid is null then
    insert into public.merchant_offers (slug, merchant, category, title, description, kind, percent, flat_amount, min_spend, max_benefit, uses_per_user, bonus_reward_id, plus_only, active, expires_at)
    values (app_private.slugify(r.merchant), trim(r.merchant), r.category, trim(r.title), coalesce(r.description, ''), r.kind, coalesce(r.percent, 0), coalesce(r.flat_amount, 0),
      coalesce(r.min_spend, 0), coalesce(r.max_benefit, 0), coalesce(r.uses_per_user, 3), r.bonus_reward_id, coalesce(r.plus_only, false), coalesce(r.active, true), r.expires_at)
    returning id into rid;
  else
    update public.merchant_offers set merchant = trim(r.merchant), category = r.category, title = trim(r.title), description = coalesce(r.description, ''), kind = r.kind,
      percent = coalesce(r.percent, 0), flat_amount = coalesce(r.flat_amount, 0), min_spend = coalesce(r.min_spend, 0), max_benefit = coalesce(r.max_benefit, 0),
      uses_per_user = r.uses_per_user, bonus_reward_id = r.bonus_reward_id, plus_only = r.plus_only, active = r.active, expires_at = r.expires_at
    where id = rid;
  end if;
  return rid;
end $$;

create function public.admin_save_reward(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.rewards; rid uuid := nullif(p ->> 'id', '')::uuid;
begin
  perform app_private.require_admin();
  if coalesce(trim(p ->> 'merchant'), '') = '' or coalesce(trim(p ->> 'name'), '') = '' then perform app_private.fail('Enter a merchant and a name.', 'REQUIRED'); end if;
  if p ->> 'unlock' = 'coins' and coalesce((p ->> 'coin_cost')::int, 0) <= 0 then perform app_private.fail('Enter a DreamCoins price above 0.', 'VALUE'); end if;
  r := jsonb_populate_record(null::public.rewards, p);
  if rid is null then
    insert into public.rewards (slug, name, merchant, category, description, terms, value_label, unlock, coin_cost, plus_only, valid_days, active)
    values (app_private.slugify(r.name), trim(r.name), trim(r.merchant), r.category, coalesce(r.description, ''), coalesce(r.terms, ''), trim(r.value_label), r.unlock,
      coalesce(r.coin_cost, 0), coalesce(r.plus_only, false), coalesce(r.valid_days, 30), coalesce(r.active, true)) returning id into rid;
  else
    update public.rewards set name = trim(r.name), merchant = trim(r.merchant), category = r.category, description = coalesce(r.description, ''), terms = coalesce(r.terms, ''),
      value_label = trim(r.value_label), unlock = r.unlock, coin_cost = coalesce(r.coin_cost, 0), plus_only = r.plus_only, valid_days = r.valid_days, active = r.active where id = rid;
  end if;
  return rid;
end $$;

create function public.admin_save_challenge(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare r public.saving_challenges; rid uuid := nullif(p ->> 'id', '')::uuid;
begin
  perform app_private.require_admin();
  if coalesce(trim(p ->> 'title'), '') = '' then perform app_private.fail('Enter a title.', 'REQUIRED'); end if;
  r := jsonb_populate_record(null::public.saving_challenges, p);
  if rid is null then
    insert into public.saving_challenges (slug, title, description, kind, target, min_amount, duration_days, reward_coins, plus_only, active)
    values (app_private.slugify(r.title), trim(r.title), coalesce(r.description, ''), r.kind, r.target, coalesce(r.min_amount, 0), r.duration_days, r.reward_coins,
      coalesce(r.plus_only, false), coalesce(r.active, true)) returning id into rid;
  else
    update public.saving_challenges set title = trim(r.title), description = coalesce(r.description, ''), kind = r.kind, target = r.target, min_amount = coalesce(r.min_amount, 0),
      duration_days = r.duration_days, reward_coins = r.reward_coins, plus_only = r.plus_only, active = r.active where id = rid;
  end if;
  return rid;
end $$;

create function public.admin_update_goal(p_goal uuid, p_name text, p_target numeric, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.savings_goals;
begin
  perform app_private.require_admin();
  select * into g from public.savings_goals where id = p_goal;
  if not found then perform app_private.fail('That pocket does not exist.', 'NOT_FOUND'); end if;
  perform app_private.lock_wallet(g.user_id);
  if g.status <> 'archived' then
    perform app_private.do_update_goal(g.user_id, g.id, p_name, p_target, g.category, g.description, g.target_date, g.cover, g.cover_image, g.theme);
  end if;
  perform app_private.do_goal_status(g.user_id, g.id, p_status);
end $$;

create function public.admin_set_plan(p_user uuid, p_plan text) returns void
language plpgsql security definer set search_path = '' as $$
declare s public.subscriptions;
begin
  perform app_private.require_admin();
  perform app_private.lock_wallet(p_user);
  select * into s from public.subscriptions where user_id = p_user and status in ('active', 'cancelling');
  if p_plan = 'plus' then
    if s.id is null then perform app_private.do_start_plus(p_user, 'admin-plus:' || gen_random_uuid());
    else update public.subscriptions set status = 'active' where id = s.id; end if;
  elsif s.id is not null then
    update public.subscriptions set status = 'expired', ended_at = now(), renews_at = now() where id = s.id;
    perform app_private.notify(p_user, 'account', 'DreamPocket Plus has ended', 'You are on the Free plan. Your existing pockets are safe.', '/plus');
  end if;
end $$;

create function public.admin_grant_coins(p_user uuid, p_amount int, p_reason text, p_key text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  perform app_private.check_key(p_key);
  if p_amount not between 1 and 100000 then perform app_private.fail('Enter between 1 and 1,00,000 DreamCoins.', 'VALUE'); end if;
  if coalesce(trim(p_reason), '') = '' then perform app_private.fail('Enter a reason. The user sees it.', 'REQUIRED'); end if;
  if app_private.award_coins(p_user, p_amount, 'promotion', trim(p_reason), 'promo:' || p_key) > 0 then
    perform app_private.notify(p_user, 'rewards', p_amount || ' DreamCoins added', trim(p_reason), '/coins', 'promo:' || p_key);
  end if;
end $$;
