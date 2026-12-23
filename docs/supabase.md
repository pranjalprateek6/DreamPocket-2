# Set up Supabase and the database

Out of the box, DreamPocket keeps its data in each visitor's own browser. Connect Supabase when you want real accounts that work across devices, with the rules enforced on a server.

Money stays simulated either way. Supabase stores the accounts and the pretend balances.

**What has been tested:** the three database files run cleanly under Supabase's permission rules. The app's sign-up, email confirmation, password reset, savings, payments, rewards and admin access passed against a local stand-in for Supabase's API. Nothing has been run on a live Supabase project yet, so do the [final checks](#7-check-that-it-works) before you share the site.

## 1. Create the project

1. Sign in at [supabase.com/dashboard](https://supabase.com/dashboard) and choose **New project**.
2. Pick a region near your users. For India, choose Mumbai.
3. Create a strong database password and keep it in a password manager. The app never needs it, but the command line does.
4. Wait until the project is ready.

## 2. Create the database

There are three files in [`supabase/migrations`](../supabase/migrations). Use **one** of these two ways to run them.

> Do not run anything from `supabase/local` on Supabase. Those files imitate Supabase inside the browser and create logins with public passwords.

### Way A: paste them into the SQL Editor

1. In your project, open **SQL Editor** and start a new query.
2. Paste the whole of the first file and choose **Run**. Wait for it to succeed.
3. Do the same with the second, then the third. The order matters:

   | Order | File | What it creates |
   |---|---|---|
   | 1 | `20261223100000_schema.sql` | tables, links between them, access rules |
   | 2 | `20261223100100_logic.sql` | money, rewards, payments and admin functions |
   | 3 | `20261223100200_catalog_and_demo.sql` | plans, offers, vouchers, challenges, and the demo data for each visitor |

If the editor warns that a query creates tables without Row Level Security, you can continue. The first file switches it on for every table further down.

Run each file once. If you later move to the command line, tell it that these are already in place:

```
npx supabase migration repair --status applied 20261223100000 20261223100100 20261223100200 --remote
```

### Way B: use the command line

Run these from the project folder. They were checked with Supabase CLI 3.8.

```
npx supabase login
```

```
npx supabase link
```

```
npx supabase db push --dry-run --remote
```

The last one only lists what would run. If it shows the three files, apply them:

```
npx supabase db push --remote
```

### Check it

Open **Table Editor**. You should see 21 tables, including `wallets`, `savings_goals` and `transactions`. `merchant_offers` and `subscription_plans` already have rows.

## 3. Set up sign-in

**[Authentication > Providers](https://supabase.com/dashboard/project/_/auth/providers)**

- **Email:** keep it on. In its password settings:
  - Set the minimum length to 8, to match the app.
  - Turn on **Require current password when changing password**. The app asks for it already, and this makes the server insist too. Emailed reset links still work.
- **Anonymous sign-ins:** turn this on. **Explore Demo** needs it, and each visitor gets a private copy of the demo.
- **Confirm email:** leave it on for real users. For a quick test, turn it off so new accounts can sign in straight away.

**[Authentication > URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration)**

- **Site URL:** your public address, such as `https://your-site.onrender.com`. Until you have one, use `http://localhost:5173`.
- **Redirect URLs:** add all three:
  - `https://your-site.onrender.com`
  - `https://your-site.onrender.com/reset-password`
  - `http://localhost:5173/**`

**Do not turn on CAPTCHA protection yet.** The app does not send a CAPTCHA token, so every sign-in would fail. If demo sign-ups are abused, lower the anonymous limit under [Rate Limits](https://supabase.com/dashboard/project/_/auth/rate-limits), or add CAPTCHA to the app first.

## 4. Set up email

Supabase's built-in email is only for testing. It sends to members of your Supabase team and no one else, two messages an hour.

Before other people sign up, connect an email service under [Authentication > SMTP](https://supabase.com/dashboard/project/_/auth/smtp). Resend, Amazon SES, Postmark, SendGrid, ZeptoMail and Brevo all work. You need a domain you own, and the service gives you the host, port, username and password.

## 5. Connect the app

Choose **Connect** at the top of your project and copy two values:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | the project URL, `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | the key that starts with `sb_publishable_` |

The publishable key is meant to be public. **Never use the secret key or the `service_role` key here.** Anything in these variables ends up in the website's code, and those keys skip every access rule.

- **On your computer:** copy `.env.example` to `.env.local`, fill in both, and restart `npm run dev`.
- **On Render:** add both under **Environment**, then deploy again. See [render.md](render.md#4-connect-supabase).

The app uses Supabase only when both are set. They are read when the site is built, so a change needs a new build.

## 6. Make yourself an admin

The demo admin login does not exist on Supabase. Sign up in the app with your own email and confirm it, then run this in the SQL Editor:

```sql
update public.users set role = 'admin' where email = 'you@example.com';
```

Then sign in at `/admin/login`. To remove access, run it again with `'user'` in place of `'admin'`.

## 7. Check that it works

- [ ] **Explore Demo** opens with ₹10,000, and still has your changes after a refresh.
- [ ] A new account starts with an empty wallet.
- [ ] The confirmation email arrives and its link signs you in.
- [ ] **Email me a reset link** on the login page lets you set a new password.
- [ ] Add money, save to a pocket, pay and refund. The totals agree on Home and in History.
- [ ] The same account shows the same data on another device.
- [ ] A normal account cannot open `/admin`. Your admin account can.
- [ ] **Security Advisor** in the dashboard shows no errors. Warnings that signed-in users can call `SECURITY DEFINER` functions are expected: those functions are how the app works, and each one checks who is calling.

## How the database protects people

- Every table has Row Level Security. People can read their own rows and no one else's.
- The app cannot write to any table directly. It calls named functions, and each one checks who is calling and whether the amounts are allowed.
- A wallet must always equal its pockets plus Unallocated. The database refuses any change that would break that.
- Each money action carries a one-time key, so a double tap does nothing the second time.
- Admin functions check the caller's role inside the database, not only on the screen.

## Looking after it

**Pausing.** Free projects pause after about a week with little activity. Open the dashboard to restore yours. Paid plans do not pause.

**Old demo visitors.** Each person who chooses Explore Demo adds an anonymous user, and Supabase does not remove them. This deletes those older than 30 days, with their demo data:

```sql
delete from auth.users
where is_anonymous is true and created_at < now() - interval '30 days';
```

**Scheduled work.** Auto Save, plan renewals and cashback confirmation are processed when a person opens the app, so there is no timed job to set up.

**Changing the database.** Add a new file to `supabase/migrations` and push it. Do not edit a file that has already run.

**Two tabs.** With Supabase, a second tab catches up when you switch to it, or within a minute. In browser mode it updates at once.

## If something goes wrong

| What you see | Cause and fix |
|---|---|
| "The demo is off" | Anonymous sign-ins are switched off. See step 3. |
| The site still behaves like the browser demo | One of the two variables is missing, or the site was not rebuilt after you added them. |
| No confirmation email | The built-in service only emails your Supabase team. See step 4. |
| An email link opens the wrong address | Fix the Site URL and Redirect URLs in step 3. |
| "Could not find the function" | One of the three files has not run. Check that all three succeeded, in order. |
| "relation already exists" | That file has already run. Go on to the next one. |
| Everything fails after a quiet week | The project is paused. Restore it in the dashboard. |

## Supabase documentation

[Anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous) · [Custom email](https://supabase.com/docs/guides/auth/auth-smtp) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [API keys](https://supabase.com/docs/guides/api/api-keys) · [Migrations](https://supabase.com/docs/guides/deployment/database-migrations) · [Rate limits](https://supabase.com/docs/guides/auth/rate-limits) · [Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
