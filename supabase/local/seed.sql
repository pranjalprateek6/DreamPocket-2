-- Local mode only: accounts that exist in the browser database from first launch.
-- These are throwaway demo credentials for a simulation. Do not reuse them anywhere.
--
--   Demo customer   demo@dreampocket.test    DemoPocket#2026
--   Demo admin      admin@dreampocket.test   AdminPocket#2026   (sign in at /admin/login)

create function local.new_user(mail text, pass text, name text) returns uuid
language sql as $$
  insert into auth.users (email, encrypted_password, raw_user_meta_data)
  values (mail, extensions.crypt(pass, extensions.gen_salt('bf', 8)), jsonb_build_object('full_name', name)) returning id
$$;

-- A few more customers so the admin dashboard has something to manage.
create function local.new_customer(mail text, name text, days int, plus boolean, top_up numeric, pockets jsonb) returns void
language plpgsql as $$
declare u uuid := local.new_user(mail, gen_random_uuid()::text, name); p jsonb; g uuid; ts timestamptz := now() - make_interval(days => days);
begin
  update public.users set is_demo = true, created_at = ts where id = u;
  if plus then
    insert into public.subscriptions (user_id, plan_code, status, price, started_at, renews_at)
    values (u, 'plus', 'active', 199, now() - interval '11 days', now() + interval '19 days');
  end if;
  perform app_private.post(u, app_private.new_tx(u, 'deposit', 'success', top_up, 'Demo money added', 'seed:deposit', ts => ts), null, top_up, ts);
  for p in select * from jsonb_array_elements(pockets) loop
    insert into public.savings_goals (user_id, name, target_amount, category, target_date, cover, created_at)
    values (u, p ->> 'name', (p ->> 'target')::numeric, p ->> 'category', current_date + 160, p ->> 'cover', ts) returning id into g;
    perform app_private.do_allocate(u, g, (p ->> 'saved')::numeric, 'seed:' || g, null, ts + interval '2 days');
    perform app_private.check_milestones(u, g, ts + interval '2 days');
  end loop;
end $$;

do $$
declare u uuid;
begin
  u := local.new_user('demo@dreampocket.test', 'DemoPocket#2026', 'Aarav Nair');
  update public.users set is_demo = true where id = u;
  perform app_private.seed_demo(u);

  u := local.new_user('admin@dreampocket.test', 'AdminPocket#2026', 'DreamPocket Admin');
  update public.users set role = 'admin' where id = u;

  perform local.new_customer('ananya@example.test', 'Ananya Rao', 38, true, 48000,
    '[{"name": "MacBook Air", "target": 95000, "saved": 26000, "category": "Technology", "cover": "laptop"},
      {"name": "Emergency Fund", "target": 30000, "saved": 15500, "category": "Emergency Fund", "cover": "shield"}]');
  perform local.new_customer('kabir@example.test', 'Kabir Mehta', 21, false, 9000,
    '[{"name": "Royal Enfield", "target": 60000, "saved": 7200, "category": "Vehicle", "cover": "road"}]');
  perform local.new_customer('meera@example.test', 'Meera Iyer', 12, false, 6500,
    '[{"name": "UX Course", "target": 8000, "saved": 6200, "category": "Education", "cover": "study"}]');
  perform local.new_customer('rohan@example.test', 'Rohan Das', 4, false, 2500, '[]');
end $$;
