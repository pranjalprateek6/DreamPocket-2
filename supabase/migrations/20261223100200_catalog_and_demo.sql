-- Default catalogue, the resettable demo account, sign-up wiring and API permissions.

create function app_private.seed_catalog() returns void
language plpgsql set search_path = '' as $$
begin
  insert into public.app_settings (key, value, label, help) values
    ('welcome_coins', 100, 'Welcome bonus', 'DreamCoins credited when an account is created.'),
    ('purchase_coins_per_100', 1, 'Coins per ₹100 spent', 'Earned on each successful demo payment.'),
    ('streak_bonus_days', 7, 'Streak bonus every (days)', 'A bonus is paid each time a streak reaches a multiple of this.'),
    ('streak_bonus_coins', 100, 'Streak bonus', 'DreamCoins paid at each streak bonus.'),
    ('offer_activation_coins', 10, 'Offer activation bonus', 'Paid the first time a user activates an offer.'),
    ('cashback_confirm_hours', 24, 'Cashback confirmation (hours)', 'How long new cashback stays pending.'),
    ('min_goal_target', 500, 'Smallest pocket target (₹)', 'Pockets cannot be created below this target.'),
    ('max_top_up', 100000, 'Largest top-up (₹)', 'Maximum demo money added at one time.')
  on conflict (key) do update set value = excluded.value, label = excluded.label, help = excluded.help;

  insert into public.subscription_plans (code, name, price, goal_limit, coin_multiplier, features) values
    ('free', 'Free', 0, 1, 1, '["One active savings pocket", "Basic savings tracking", "Standard milestones", "Basic DreamCoins", "Standard offers", "Basic reminders"]'),
    ('plus', 'DreamPocket Plus', 199, null, 1.5, '["Unlimited active savings pockets", "Exclusive reward offers", "Premium vouchers", "Advanced savings analytics", "Custom pocket themes", "Premium challenges", "1.5x DreamCoins on savings and purchases", "Exclusive badges"]')
  on conflict (code) do update set name = excluded.name, price = excluded.price, goal_limit = excluded.goal_limit,
    coin_multiplier = excluded.coin_multiplier, features = excluded.features, updated_at = now();

  insert into public.milestone_rules (percent, title, coins, grants_voucher, enabled) values
    (10, 'First milestone', 50, false, true), (25, 'Progress milestone', 100, true, true), (50, 'Halfway', 250, true, true),
    (75, 'Near completion', 400, false, true), (100, 'Goal completed', 1000, true, true)
  on conflict (percent) do update set title = excluded.title, coins = excluded.coins, grants_voucher = excluded.grants_voucher, enabled = excluded.enabled;

  insert into public.rewards (slug, name, merchant, category, description, terms, value_label, unlock, coin_cost, plus_only, valid_days) values
    ('cafe-100', '₹100 off your order', 'Corner Café', 'Food', 'Coffee, breakfast and quick lunches.', 'One use. Minimum bill ₹300.', '₹100 off', 'coins', 150, false, 30),
    ('tiffin-delivery', 'A month of free delivery', 'Tiffin Trail', 'Food', 'No delivery fee on home-style meals.', 'Orders above ₹199.', 'Free delivery', 'coins', 200, false, 30),
    ('solemate-15', '15% off sneakers', 'Solemate Footwear', 'Fashion', 'Valid on full-price running and lifestyle pairs.', 'Up to ₹900 off. One use.', '15% off', 'coins', 300, false, 45),
    ('dailycart-200', '₹200 off household basics', 'Daily Cart', 'Shopping', 'Groceries, home care and pantry staples.', 'Minimum bill ₹1,200.', '₹200 off', 'coins', 400, false, 30),
    ('gaming-250', '₹250 store credit', 'Gaming Store', 'Gaming', 'Games, controllers and gift cards.', 'One use. Not valid on consoles.', '₹250 credit', 'coins', 500, false, 60),
    ('cashback-pass', 'Extra 2% cashback pass', 'DreamPocket', 'Cashback', 'A promotional pass for one eligible demo purchase.', 'Illustrative promotion. No cash value.', '+2% cashback', 'coins', 600, false, 30),
    ('volt-500', '₹500 off accessories', 'Volt Electronics', 'Electronics', 'Headphones, chargers, cases and storage.', 'Minimum bill ₹2,500.', '₹500 off', 'coins', 900, false, 60),
    ('wayfare-750', '₹750 off a weekend stay', 'Wayfare Travels', 'Travel', 'Two nights or more at partner stays.', 'Subject to availability in the demo catalogue.', '₹750 off', 'coins', 1200, false, 90),
    ('plus-lounge', 'Airport lounge visit', 'Wayfare Travels', 'Travel', 'One visit for you and a guest.', 'Plus members. One use.', '1 visit', 'coins', 800, true, 90),
    ('plus-gaming-1000', '₹1,000 store credit', 'Gaming Store', 'Gaming', 'Valid on games, consoles and accessories.', 'Plus members. One use.', '₹1,000 credit', 'coins', 1500, true, 90),
    ('ms-gaming', 'Special gaming voucher', 'Gaming Store', 'Gaming', 'Unlocked by reaching a savings milestone or shopping at Gaming Store.', 'One use. Minimum bill ₹1,000.', '₹300 off', 'milestone', 0, false, 45),
    ('ms-electronics', 'Electronics milestone voucher', 'Volt Electronics', 'Electronics', 'Unlocked by reaching a savings milestone.', 'One use. Minimum bill ₹3,000.', '₹400 off', 'milestone', 0, false, 45),
    ('ms-travel', 'Travel milestone voucher', 'Wayfare Travels', 'Travel', 'Unlocked by reaching a savings milestone.', 'One use on stays or buses.', '₹350 off', 'milestone', 0, false, 60),
    ('ms-fashion', 'Fashion milestone voucher', 'Solemate Footwear', 'Fashion', 'Unlocked by reaching a savings milestone.', 'One use. Full-price pairs only.', '₹300 off', 'milestone', 0, false, 45),
    ('ms-shopping', 'Everyday milestone voucher', 'Daily Cart', 'Shopping', 'Unlocked by reaching a savings milestone.', 'One use. Minimum bill ₹800.', '₹200 off', 'milestone', 0, false, 45),
    ('ms-plus-gaming', 'Plus gaming voucher', 'Gaming Store', 'Gaming', 'A larger milestone voucher for Plus members.', 'One use. Minimum bill ₹1,500.', '₹600 off', 'milestone', 0, true, 60),
    ('ms-plus-travel', 'Plus travel voucher', 'Wayfare Travels', 'Travel', 'A larger milestone voucher for Plus members.', 'One use on stays or flights.', '₹700 off', 'milestone', 0, true, 90)
  on conflict (slug) do update set name = excluded.name, merchant = excluded.merchant, category = excluded.category, description = excluded.description,
    terms = excluded.terms, value_label = excluded.value_label, unlock = excluded.unlock, coin_cost = excluded.coin_cost,
    plus_only = excluded.plus_only, valid_days = excluded.valid_days, active = true;

  insert into public.merchant_offers (slug, merchant, category, title, description, kind, percent, flat_amount, min_spend, max_benefit, uses_per_user, plus_only, bonus_reward_id, expires_at)
  select v.slug, v.merchant, v.category, v.title, v.description, v.kind, v.percent, v.flat, v.min_spend, v.max_benefit, v.uses, v.plus,
    (select id from public.rewards where slug = v.bonus), now() + make_interval(days => v.days)
  from (values
    ('gaming-store', 'Gaming Store', 'Gaming', '5% demo cashback and a gaming voucher', 'Cashback on consoles, games and accessories, plus a voucher on your first eligible purchase.', 'cashback_percent', 5, 0, 500, 500, 10, false, 'ms-gaming', 120),
    ('amazon', 'Amazon', 'Shopping', 'Up to 5% demo cashback', 'Cashback across electronics, home and everyday orders.', 'cashback_percent', 5, 0, 500, 250, 3, false, null, 90),
    ('myntra', 'Myntra', 'Fashion', 'Up to 10% demo discount', 'Taken off the bill before you pay.', 'discount_percent', 10, 0, 999, 500, 3, false, null, 60),
    ('zomato', 'Zomato', 'Food', '₹100 demo cashback', 'Flat cashback on one food order at a time.', 'cashback_flat', 0, 100, 399, 0, 3, false, null, 45),
    ('volt', 'Volt Electronics', 'Electronics', '3% demo cashback', 'Laptops, phones, audio and accessories.', 'cashback_percent', 3, 0, 2000, 1000, 3, false, null, 90),
    ('wayfare', 'Wayfare Travels', 'Travel', '4% demo cashback on trips', 'Flights, buses and stays.', 'cashback_percent', 4, 0, 1000, 600, 3, false, null, 120),
    ('solemate', 'Solemate Footwear', 'Fashion', '8% demo discount', 'Taken off full-price pairs before you pay.', 'discount_percent', 8, 0, 1500, 400, 3, false, null, 75),
    ('aurum', 'Aurum Audio', 'Electronics', '8% demo cashback for Plus', 'Headphones, speakers and turntables.', 'cashback_percent', 8, 0, 2000, 1500, 3, true, null, 120)
  ) as v(slug, merchant, category, title, description, kind, percent, flat, min_spend, max_benefit, uses, plus, bonus, days)
  on conflict (slug) do update set merchant = excluded.merchant, category = excluded.category, title = excluded.title, description = excluded.description,
    kind = excluded.kind, percent = excluded.percent, flat_amount = excluded.flat_amount, min_spend = excluded.min_spend, max_benefit = excluded.max_benefit,
    uses_per_user = excluded.uses_per_user, plus_only = excluded.plus_only, bonus_reward_id = excluded.bonus_reward_id, expires_at = excluded.expires_at, active = true;

  insert into public.saving_challenges (slug, title, description, kind, target, min_amount, duration_days, reward_coins, plus_only) values
    ('weekly-500', 'Save ₹500 every week', 'Move at least ₹500 into your pockets in each of four weeks.', 'weekly_amount', 4, 500, 28, 250, false),
    ('streak-7', 'Seven-day saving streak', 'Save any amount, seven days in a row.', 'streak', 7, 0, 14, 150, false),
    ('daily-50', 'Save ₹50 every day for 30 days', 'Move at least ₹50 into any pocket each day.', 'daily_amount', 30, 50, 30, 500, false),
    ('halfway', 'Reach 50% of a goal', 'Take any pocket to the halfway mark.', 'goal_percent', 50, 0, 180, 200, false),
    ('first-goal', 'Complete your first savings goal', 'Fully fund a pocket, then mark it complete.', 'complete_goal', 1, 0, 365, 500, false),
    ('three-pockets', 'Fund three pockets', 'Keep three pockets open with savings in each.', 'goal_count', 3, 0, 60, 200, true),
    ('weekly-2000', 'Save ₹2,000 every week', 'A bigger weekly commitment for four weeks.', 'weekly_amount', 4, 2000, 28, 600, true)
  on conflict (slug) do update set title = excluded.title, description = excluded.description, kind = excluded.kind, target = excluded.target,
    min_amount = excluded.min_amount, duration_days = excluded.duration_days, reward_coins = excluded.reward_coins, plus_only = excluded.plus_only, active = true;
end $$;

select app_private.seed_catalog();

-- Demo account ------------------------------------------------------------------
-- Six weeks of history that ends at exactly: PS5 5,000 + Goa Trip 3,000 + Nike Shoes 1,500 + Unallocated 500 = 10,000.
-- The account is Free with three pockets because its Plus month has lapsed, which shows how existing pockets are preserved.

create function app_private.demo_ts(days_ago int, at_time time) returns timestamptz
language sql stable set search_path = '' as $$
  select ((app_private.ist(now()) - days_ago) + at_time) at time zone 'Asia/Kolkata'
$$;

create function app_private.clear_account(u uuid) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.notifications where user_id = u;
  delete from public.user_challenges where user_id = u;
  delete from public.cashback_records where user_id = u;
  delete from public.offer_activations where user_id = u;
  delete from public.milestone_claims where user_id = u;
  delete from public.reward_redemptions where user_id = u;
  delete from public.dreamcoins_ledger where user_id = u;
  delete from public.subscriptions where user_id = u;
  delete from public.auto_save_rules where user_id = u;
  delete from public.savings_allocations where user_id = u;
  delete from public.transactions where user_id = u;
  delete from public.savings_goals where user_id = u;
  update public.wallets set balance = 0, unallocated = 0, updated_at = now() where user_id = u;
end $$;

create function app_private.seed_demo(u uuid) returns void
language plpgsql set search_path = '' as $$
declare
  ps5 uuid; goa uuid; nike uuid; tx uuid; pay_game uuid; pay_volt uuid; pay_food uuid; r record; ts timestamptz; red uuid; n int := 0;
begin
  perform app_private.clear_account(u);
  update public.profiles set full_name = 'Aarav Nair', avatar_url = null, theme = 'midnight', updated_at = now(),
    notification_prefs = '{"savings": true, "rewards": true, "payments": true, "deals": true, "reminders": true}' where user_id = u;

  insert into public.savings_goals (user_id, name, target_amount, category, description, target_date, cover, created_at) values
    (u, 'PS5', 50000, 'Gaming', 'Console, second controller and one game.', app_private.ist(now()) + 300, 'console', app_private.demo_ts(44, '10:05'))
    returning id into ps5;
  insert into public.savings_goals (user_id, name, target_amount, category, description, target_date, cover, created_at) values
    (u, 'Goa Trip', 12000, 'Travel', 'Long weekend with friends. Bus, stay and scooters.', app_private.ist(now()) + 75, 'coast', app_private.demo_ts(43, '19:20'))
    returning id into goa;
  insert into public.savings_goals (user_id, name, target_amount, category, description, target_date, cover, created_at) values
    (u, 'Nike Shoes', 15000, 'Shopping', 'A proper pair of running shoes.', app_private.ist(now()) + 120, 'sneaker', app_private.demo_ts(41, '21:10'))
    returning id into nike;

  -- days ago, time, kind, amount, from, to (x = outside the wallet, u = Unallocated), text, merchant
  for r in select * from (values
    (44, '10:00'::time, 'deposit',      5000, 'x', 'u', 'Demo money added', null),
    (44, '10:05'::time, 'allocation',   1500, 'u', 'p', 'Saved to PS5', null),
    (43, '19:20'::time, 'allocation',   1000, 'u', 'g', 'Saved to Goa Trip', null),
    (41, '21:10'::time, 'allocation',   1200, 'u', 'n', 'Saved to Nike Shoes', null),
    (37, '08:45'::time, 'allocation',    600, 'u', 'p', 'Saved to PS5', null),
    (30, '09:30'::time, 'deposit',      6000, 'x', 'u', 'Demo money added', null),
    (30, '09:32'::time, 'allocation',   1500, 'u', 'p', 'Saved to PS5', null),
    (28, '20:15'::time, 'allocation',   1500, 'u', 'g', 'Saved to Goa Trip', null),
    (26, '11:40'::time, 'payment',       450, 'u', 'x', 'Paid to Corner Café', 'Corner Café'),
    (24, '18:05'::time, 'allocation',   1800, 'u', 'n', 'Saved to Nike Shoes', null),
    (20, '17:25'::time, 'payment',      2200, 'n', 'x', 'Paid to Solemate Footwear', 'Solemate Footwear'),
    (18, '09:10'::time, 'allocation',    900, 'u', 'p', 'Saved to PS5', null),
    (16, '13:50'::time, 'payment',      1500, 'g', 'x', 'Paid to Wayfare Travels', 'Wayfare Travels'),
    (14, '09:00'::time, 'deposit',      4000, 'x', 'u', 'Demo money added', null),
    (14, '09:04'::time, 'allocation',   1200, 'u', 'p', 'Saved to PS5', null),
    (13, '20:40'::time, 'allocation',    900, 'u', 'g', 'Saved to Goa Trip', null),
    (12, '22:05'::time, 'reallocation',  300, 'n', 'p', 'Moved from Nike Shoes to PS5', null),
    (9,  '19:30'::time, 'payment',      1800, 'p', 'x', 'Paid to Gaming Store', 'Gaming Store'),
    (7,  '09:15'::time, 'deposit',      1500, 'x', 'u', 'Demo money added', null),
    (7,  '19:30'::time, 'cashback',       90, 'x', 'u', 'Cashback from Gaming Store', 'Gaming Store'),
    (6,  '08:50'::time, 'allocation',    400, 'u', 'n', 'Saved to Nike Shoes', null),
    (5,  '08:35'::time, 'allocation',    600, 'u', 'g', 'Saved to Goa Trip', null),
    (5,  '18:20'::time, 'payment',       999, 'p', 'x', 'Paid to Volt Electronics', 'Volt Electronics'),
    (4,  '12:10'::time, 'refund',        999, 'x', 'p', 'Refund from Volt Electronics', 'Volt Electronics'),
    (4,  '20:30'::time, 'allocation',    400, 'u', 'p', 'Saved to PS5', null),
    (3,  '09:05'::time, 'allocation',    300, 'u', 'n', 'Saved to Nike Shoes', null),
    (3,  '20:55'::time, 'payment',       640, 'u', 'x', 'Paid to Zomato', 'Zomato'),
    (2,  '08:40'::time, 'allocation',    500, 'u', 'g', 'Saved to Goa Trip', null),
    (1,  '08:30'::time, 'allocation',    400, 'u', 'p', 'Saved to PS5', null),
    (1,  '08:32'::time, 'allocation',    300, 'u', 'n', 'Saved to Nike Shoes', null)
  ) as v(d, t, kind, amt, src, dst, txt, shop)
  loop
    n := n + 1;
    ts := app_private.demo_ts(r.d, r.t);
    tx := app_private.new_tx(u, r.kind, 'success', r.amt, r.txt, 'demo:' || n,
      case when r.kind = 'allocation' or r.src in ('x', 'u') then case r.dst when 'p' then ps5 when 'g' then goa when 'n' then nike end
           else case r.src when 'p' then ps5 when 'g' then goa when 'n' then nike end end,
      case when r.kind = 'reallocation' then case r.dst when 'p' then ps5 when 'g' then goa when 'n' then nike end end,
      r.shop, null, case when r.kind = 'payment' then jsonb_build_object('bill', r.amt, 'discount', 0, 'cashback', 0) else '{}'::jsonb end, ts);
    if r.src <> 'x' then
      perform app_private.post(u, tx, case r.src when 'p' then ps5 when 'g' then goa when 'n' then nike end, -r.amt, ts);
    end if;
    if r.dst <> 'x' then
      perform app_private.post(u, tx, case r.dst when 'p' then ps5 when 'g' then goa when 'n' then nike end, r.amt, ts);
    end if;
    if r.shop = 'Gaming Store' and r.kind = 'payment' then pay_game := tx; end if;
    if r.shop = 'Volt Electronics' and r.kind = 'payment' then pay_volt := tx; end if;
    if r.shop = 'Volt Electronics' and r.kind = 'refund' then update public.transactions set parent_id = pay_volt where id = tx; end if;
    if r.shop = 'Zomato' then pay_food := tx; end if;
    if r.kind = 'payment' then
      insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key, created_at)
      values (u, floor(r.amt / 100 * case when r.d > 14 then 1.5 else 1 end), 'purchase', 'Purchase at ' || r.shop, 'purchase:' || tx, ts);
    end if;
  end loop;

  update public.transactions set status = 'refunded' where id = pay_volt;
  update public.transactions t set meta = t.meta || jsonb_build_object('offer_id', o.id, 'cashback', case when t.id = pay_game then 90 else 100 end)
  from public.merchant_offers o where (t.id = pay_game and o.slug = 'gaming-store') or (t.id = pay_food and o.slug = 'zomato');
  insert into public.transactions (user_id, type, status, amount, description, merchant, goal_id, idempotency_key, meta, created_at) values
    (u, 'payment', 'failed', 1299, 'Paid to Amazon', 'Amazon', goa, 'demo:failed',
      '{"bill": 1299, "discount": 0, "failure": "Declined by the simulator. No money left your pocket."}', app_private.demo_ts(2, '21:15')),
    (u, 'payment', 'pending', 1200, 'Paid to Wayfare Travels', 'Wayfare Travels', goa, 'demo:pending',
      '{"bill": 1200, "discount": 0}', app_private.demo_ts(1, '19:45')),
    (u, 'subscription', 'success', 199, 'DreamPocket Plus started', null, null, 'demo:sub', '{"off_wallet": true}', app_private.demo_ts(44, '10:03'));

  insert into public.subscriptions (user_id, plan_code, status, price, started_at, renews_at, ended_at)
  values (u, 'plus', 'expired', 199, app_private.demo_ts(44, '10:03'), app_private.demo_ts(14, '08:00'), app_private.demo_ts(14, '08:00'));

  insert into public.cashback_records (user_id, transaction_id, offer_id, merchant, amount, status, reason, due_at, created_at, resolved_at)
  select u, x.tx, (select id from public.merchant_offers where slug = x.slug), x.shop, x.amt, x.st, x.why, x.due, x.made, x.done from (values
    (pay_game, 'gaming-store', 'Gaming Store', 90, 'confirmed', '', app_private.demo_ts(7, '19:30'), app_private.demo_ts(9, '19:30'), app_private.demo_ts(7, '19:30')),
    (pay_volt, 'volt', 'Volt Electronics', 30, 'rejected', 'The purchase was refunded.', app_private.demo_ts(4, '12:10'), app_private.demo_ts(5, '18:20'), app_private.demo_ts(4, '12:10')),
    (pay_food, 'zomato', 'Zomato', 100, 'pending', '', now() + interval '30 days', app_private.demo_ts(3, '20:55'), null)
  ) as x(tx, slug, shop, amt, st, why, due, made, done);

  insert into public.offer_activations (user_id, offer_id, created_at)
  select u, id, app_private.demo_ts(10, '19:00') from public.merchant_offers where slug in ('gaming-store', 'zomato', 'volt', 'wayfare');
  insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key, created_at)
  select u, 10, 'promotion', 'Activated ' || merchant || ' offer', 'activate:' || id, app_private.demo_ts(10, '19:00')
  from public.merchant_offers where slug in ('gaming-store', 'zomato', 'volt', 'wayfare');

  -- Milestones already earned. Plus paid 1.5x while it was active.
  for r in select * from (values
    (goa, 'Goa Trip', 10, 75, 28, '20:15'::time), (nike, 'Nike Shoes', 10, 75, 24, '18:05'::time),
    (ps5, 'PS5', 10, 50, 14, '09:04'::time), (goa, 'Goa Trip', 25, 100, 2, '08:40'::time)
  ) as v(g, nm, pct, c, d, t)
  loop
    ts := app_private.demo_ts(r.d, r.t);
    red := null;
    if r.pct = 25 then
      insert into public.reward_redemptions (user_id, reward_id, source, source_label, goal_id, status, client_key, expires_at, created_at)
      select u, id, 'milestone', 'Goa Trip reached 25%', goa, 'available', 'milestone:' || goa || ':25', now() + interval '58 days', ts
      from public.rewards where slug = 'ms-travel' returning id into red;
    end if;
    insert into public.milestone_claims (user_id, goal_id, percent, coins, redemption_id, created_at) values (u, r.g, r.pct, r.c, red, ts);
    insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key, goal_id, created_at)
    values (u, r.c, 'milestone', r.nm || ' reached ' || r.pct || '%', 'milestone:' || r.g || ':' || r.pct, r.g, ts);
  end loop;

  insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key, created_at) values
    (u, 100, 'welcome', 'Welcome to DreamPocket', 'welcome', app_private.demo_ts(44, '09:58')),
    (u, 300, 'challenge', 'Challenge completed: Fund three pockets', 'challenge:demo', app_private.demo_ts(41, '21:10')),
    (u, 75, 'promotion', 'Festive savings campaign', 'promo:festive', app_private.demo_ts(33, '10:00')),
    (u, -9, 'reversal', 'Refund from Volt Electronics', 'refund:' || pay_volt, app_private.demo_ts(4, '12:10'));

  insert into public.reward_redemptions
    (user_id, reward_id, source, source_label, status, code, coins_spent, client_key, expires_at, created_at, claimed_at, redeemed_at)
  select u, w.id, x.src, x.lbl, x.st, x.code, x.cost, 'demo:' || x.slug, x.ex, x.made, x.made, x.used
  from (values
    ('cafe-100', 'coins', '150 DreamCoins', 'redeemed', app_private.new_code('Corner'), 150, app_private.demo_ts(-5, '09:00'), app_private.demo_ts(25, '10:00'), app_private.demo_ts(22, '12:30')),
    ('ms-fashion', 'promotion', 'Festive savings campaign', 'claimed', app_private.new_code('Solemate'), 0, app_private.demo_ts(-26, '09:00'), app_private.demo_ts(12, '10:00'), null::timestamptz),
    ('ms-electronics', 'promotion', 'Festive savings campaign', 'expired', app_private.new_code('Volt'), 0, app_private.demo_ts(3, '09:00'), app_private.demo_ts(33, '10:00'), null::timestamptz)
  ) as x(slug, src, lbl, st, code, cost, ex, made, used) join public.rewards w on w.slug = x.slug;
  insert into public.dreamcoins_ledger (user_id, amount, kind, description, ref_key, created_at)
  values (u, -150, 'redemption', '₹100 off your order', 'redeem:demo', app_private.demo_ts(25, '10:00'));
  insert into public.transactions (user_id, type, status, amount, description, merchant, idempotency_key, meta, created_at)
  values (u, 'reward', 'success', 0, '₹100 off your order claimed', 'Corner Café', 'demo:reward', '{"coins": -150}', app_private.demo_ts(25, '10:00'));
  insert into public.reward_redemptions (user_id, reward_id, source, source_label, transaction_id, status, client_key, expires_at, created_at)
  select u, w.id, 'purchase', 'Purchase at Gaming Store', pay_game, 'available', 'offer-bonus:' || o.id, now() + interval '36 days', app_private.demo_ts(9, '19:30')
  from public.rewards w, public.merchant_offers o where w.slug = 'ms-gaming' and o.slug = 'gaming-store';

  insert into public.user_challenges (user_id, challenge_id, status, progress, coins_awarded, joined_at, deadline, completed_at)
  select u, c.id, x.st, x.p, x.got, app_private.demo_ts(x.d, x.t), app_private.demo_ts(x.d - c.duration_days, x.t), x.done
  from (values
    ('weekly-500', 'active', 2, 0, 14, '08:55'::time, null::timestamptz),
    ('streak-7', 'active', 6, 0, 6, '08:45'::time, null),
    ('halfway', 'active', 25, 0, 20, '08:45'::time, null),
    ('three-pockets', 'completed', 3, 300, 43, '19:00'::time, app_private.demo_ts(41, '21:10'))
  ) as x(slug, st, p, got, d, t, done) join public.saving_challenges c on c.slug = x.slug;

  insert into public.auto_save_rules (user_id, goal_id, amount, frequency, next_run_at, active, created_at)
  values (u, goa, 250, 'weekly', now() + interval '7 days', false, app_private.demo_ts(20, '10:00'));

  insert into public.notifications (user_id, kind, title, body, link, dedupe_key, read_at, created_at) values
    (u, 'rewards', 'Goa Trip reached 25%', '100 DreamCoins added and a Wayfare Travels voucher is ready to claim.', '/pockets/' || goa, 'demo:goa25', null, app_private.demo_ts(2, '08:40')),
    (u, 'payments', 'Payment to Amazon failed', 'No money left Goa Trip.', '/history', 'demo:amazon', null, app_private.demo_ts(2, '21:15')),
    (u, 'payments', '₹90 demo cashback confirmed', 'Added to Unallocated from your Gaming Store purchase.', '/cashback', 'demo:cb', now(), app_private.demo_ts(7, '19:30')),
    (u, 'account', 'DreamPocket Plus has ended', 'You are on the Free plan. Your existing pockets are safe.', '/plus', 'demo:plus', now(), app_private.demo_ts(14, '08:00'));
end $$;

create function public.reset_demo() returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := app_private.uid();
begin
  perform app_private.lock_wallet(u);
  if not exists (select 1 from public.users where id = u and is_demo) then
    perform app_private.fail('Only the demo account can be reset.', 'FORBIDDEN');
  end if;
  perform app_private.seed_demo(u);
end $$;

create function public.admin_restore_defaults() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.require_admin();
  perform app_private.seed_catalog();
end $$;

-- Every sign-up gets an empty wallet. Anonymous sign-ins ("Explore demo") get their own private copy of the demo data.
create function app_private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app_private.open_account(new.id, new.email, new.raw_user_meta_data ->> 'full_name', coalesce(new.is_anonymous, false));
  if coalesce(new.is_anonymous, false) then perform app_private.seed_demo(new.id); end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function app_private.handle_new_user();

-- Permissions -------------------------------------------------------------------
-- Nothing in app_private is callable by app users except the read-only helpers used by row-level security and snapshots.
-- API functions are for signed-in users only.

revoke execute on all functions in schema app_private from public, anon, authenticated;
grant execute on function app_private.is_admin(), app_private.uid(), app_private.require_admin(), app_private.fail(text, text),
  app_private.ist(timestamptz), app_private.savings_by_day(uuid), app_private.current_streak(uuid) to authenticated;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in (
      'get_me', 'sync_account', 'get_snapshot', 'add_money', 'allocate', 'reallocate', 'create_goal', 'update_goal', 'set_goal_status',
      'save_auto_rule', 'delete_auto_rule', 'run_auto_rule', 'pay', 'resolve_payment', 'refund_payment', 'resolve_cashback', 'activate_offer',
      'buy_reward', 'claim_voucher', 'redeem_voucher', 'join_challenge', 'start_plus', 'cancel_plus', 'expire_plus', 'update_profile',
      'mark_notifications_read', 'reset_demo', 'admin_snapshot', 'admin_save_milestone', 'admin_save_setting', 'admin_save_plan',
      'admin_save_offer', 'admin_save_reward', 'admin_save_challenge', 'admin_update_goal', 'admin_set_plan', 'admin_grant_coins', 'admin_restore_defaults')
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
