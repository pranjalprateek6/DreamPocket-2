# DreamPocket

**Save for what matters. Spend with purpose.**

DreamPocket is a savings and rewards app for India. You split one balance into pockets, one for each thing you are saving for, earn rewards as each pocket fills, and pay straight from the pocket you saved in.

Every pocket shows the thing itself. It starts as a plain one-colour model and turns into the real object as you save.

> **This is a simulation.** Every balance, payment, refund, voucher and cashback amount is pretend. DreamPocket holds no money, connects to no bank or payment service, and never asks for KYC, Aadhaar or PAN. Amazon, Myntra and Zomato appear only as illustrative offers. There is no partnership with them.

<a href="docs/screenshots/pockets.jpg"><img src="docs/screenshots/pockets.jpg" alt="The Pockets page, with a PS5, a Goa trip and Nike shoes part filled" width="100%"></a>

**On this page:** [Quick start](#quick-start) · [Logins](#logins) · [Features](#features) · [Screenshots](#screenshots) · [How it was made](#how-it-was-made) · [How it works](#how-it-works) · [Tests](#tests) · [What is not done](#what-is-not-done)

**Guides**

| Guide | What it covers |
|---|---|
| [Run it on your computer](docs/local-setup.md) | Install, sign in, things to try, tests |
| [Set up Supabase and the database](docs/supabase.md) | Real accounts on a server |
| [Put it online with Render](docs/render.md) | Free hosting from this repository |
| [Design](DESIGN.md) | The idea, rules, type, colour, and how to add an object |

## Quick start

You need [Node.js](https://nodejs.org/) 22.22 or later, or any version 24.

```
git clone https://github.com/pranjalprateek6/DreamPocket-2.git
cd DreamPocket-2
npm ci
npm run dev
```

Open http://localhost:5173 and choose **Explore Demo**. There is no server or database to set up.

On a phone the first page is the three-step introduction. On anything wider it is the public website, which is also at `/tour`.

## Logins

| Account | Email | Password | Where |
|---|---|---|---|
| Demo customer | `demo@dreampocket.test` | `DemoPocket#2026` | `/login`, or choose **Explore Demo** |
| Demo admin | `admin@dreampocket.test` | `AdminPocket#2026` | `/admin/login` |

These are public, throwaway logins. They exist only in browser mode, where each visitor has a separate copy of the data. They do not exist on Supabase, where you [make your own admin](docs/supabase.md#6-make-yourself-an-admin). You can also sign up with any email and a password of 8 or more characters with a letter and a number.

The demo starts with ₹10,000: ₹5,000 for a PS5, ₹3,000 for a Goa trip, ₹1,500 for Nike shoes and ₹500 unallocated, plus 750 DreamCoins. It is on the Free plan with three pockets because its Plus month has lapsed, which shows that existing pockets are kept and new ones are blocked. **Profile > Reset demo data** starts it again.

## Features

**Saving**
- Pockets with a target, date, category, description, picture and theme
- Add savings, move money between pockets, edit, pause, archive and complete
- Add demo money, and set up Auto Save on a repeating schedule
- Milestones at 10, 25, 50, 75 and 100%, each rewarded once

**Paying**
- Choose a merchant, an amount and a pocket, then see the summary before confirming
- Successful, failed, pending and refunded payments. Only a successful one takes money
- Refunds go back to the pocket that paid

**Rewards**
- DreamCoins for milestones, streaks, challenges, purchases and offers, with a full history
- Vouchers to claim or buy with coins, each with a unique demo code: available, claimed, redeemed and expired
- DreamDeals: search, filter and activate offers, then track cashback as pending, confirmed or rejected
- Saving challenges, streaks and badges

**Membership**
- Free: one active pocket
- Plus, ₹199 a month (simulated): unlimited pockets, insights, themes, and extra vouchers and challenges
- Upgrade, cancel, resume and expiry. No pocket is ever removed

**Account**
- Sign up, log in and log out, with password rules and password change. Supabase adds email confirmation and password reset by email
- History with filters and search, notifications with settings, three themes, help

**Admin, on a separate sign-in**
- Users, pockets and transactions
- Prices, milestone rewards, coin rules, offers, cashback percentages, vouchers and challenges
- A check that every wallet matches its ledger

## Screenshots

Full pages, taken in a desktop browser at 1440 pixels wide with the demo data. Choose any picture to open it at full size.

### Home

<a href="docs/screenshots/home.jpg"><img src="docs/screenshots/home.jpg" alt="Home: wallet balance, savings pockets, DreamCoins, rewards, deals and recent transactions" width="100%"></a>

### Paying from a pocket

<table>
<tr>
<td valign="top" width="50%"><b>1. Choose a merchant</b><br><a href="docs/screenshots/pay.jpg"><img src="docs/screenshots/pay.jpg" alt="1. Choose a merchant"></a></td>
<td valign="top" width="50%"><b>2. Enter the amount and pick a pocket</b><br><sub>The chosen pocket has the emerald border.</sub><br><a href="docs/screenshots/pay-summary.jpg"><img src="docs/screenshots/pay-summary.jpg" alt="2. Enter the amount and pick a pocket"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>3. Confirm</b><br><sub>The demo control picks success, pending or failure.</sub><br><a href="docs/screenshots/pay-confirm.jpg"><img src="docs/screenshots/pay-confirm.jpg" alt="3. Confirm"></a></td>
<td valign="top" width="50%"><b>4. Result</b><br><sub>PS5 drops from ₹5,000 to ₹3,000.</sub><br><a href="docs/screenshots/pay-success.jpg"><img src="docs/screenshots/pay-success.jpg" alt="4. Result"></a></td>
</tr>
</table>

### Pockets

<table>
<tr>
<td valign="top" width="50%"><b>All pockets</b><br><a href="docs/screenshots/pockets.jpg"><img src="docs/screenshots/pockets.jpg" alt="All pockets"></a></td>
<td valign="top" width="50%"><b>One pocket</b><br><sub>Milestones, savings history and rewards.</sub><br><a href="docs/screenshots/pocket.jpg"><img src="docs/screenshots/pocket.jpg" alt="One pocket"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>New pocket</b><br><a href="docs/screenshots/pocket-new.jpg"><img src="docs/screenshots/pocket-new.jpg" alt="New pocket"></a></td>
<td valign="top" width="50%"><b>Edit a pocket</b><br><a href="docs/screenshots/pocket-edit.jpg"><img src="docs/screenshots/pocket-edit.jpg" alt="Edit a pocket"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>The Free plan limit</b><br><sub>Existing pockets are kept.</sub><br><a href="docs/screenshots/pocket-limit.jpg"><img src="docs/screenshots/pocket-limit.jpg" alt="The Free plan limit"></a></td>
<td valign="top" width="50%"><b>Insights, with Plus</b><br><a href="docs/screenshots/insights.jpg"><img src="docs/screenshots/insights.jpg" alt="Insights, with Plus"></a></td>
</tr>
</table>

### Rewards, DreamCoins, deals and challenges

<table>
<tr>
<td valign="top" width="50%"><b>Rewards</b><br><a href="docs/screenshots/rewards.jpg"><img src="docs/screenshots/rewards.jpg" alt="Rewards"></a></td>
<td valign="top" width="50%"><b>DreamCoins</b><br><a href="docs/screenshots/dreamcoins.jpg"><img src="docs/screenshots/dreamcoins.jpg" alt="DreamCoins"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>DreamDeals</b><br><a href="docs/screenshots/deals.jpg"><img src="docs/screenshots/deals.jpg" alt="DreamDeals"></a></td>
<td valign="top" width="50%"><b>A deal</b><br><a href="docs/screenshots/deal.jpg"><img src="docs/screenshots/deal.jpg" alt="A deal"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>Cashback tracking</b><br><a href="docs/screenshots/cashback.jpg"><img src="docs/screenshots/cashback.jpg" alt="Cashback tracking"></a></td>
<td valign="top" width="50%"><b>Saving challenges</b><br><a href="docs/screenshots/challenges.jpg"><img src="docs/screenshots/challenges.jpg" alt="Saving challenges"></a></td>
</tr>
</table>

### History and account

<table>
<tr>
<td valign="top" width="50%"><b>History</b><br><a href="docs/screenshots/history.jpg"><img src="docs/screenshots/history.jpg" alt="History"></a></td>
<td valign="top" width="50%"><b>Profile and settings</b><br><a href="docs/screenshots/profile.jpg"><img src="docs/screenshots/profile.jpg" alt="Profile and settings"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>Free and Plus compared</b><br><a href="docs/screenshots/plus.jpg"><img src="docs/screenshots/plus.jpg" alt="Free and Plus compared"></a></td>
<td valign="top" width="50%"><b>Notifications</b><br><a href="docs/screenshots/notifications.jpg"><img src="docs/screenshots/notifications.jpg" alt="Notifications"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>Help and support</b><br><a href="docs/screenshots/help.jpg"><img src="docs/screenshots/help.jpg" alt="Help and support"></a></td>
<td valign="top" width="50%"><b>About</b><br><a href="docs/screenshots/about.jpg"><img src="docs/screenshots/about.jpg" alt="About"></a></td>
</tr>
</table>

### Website and sign-in

<a href="docs/screenshots/website.jpg"><img src="docs/screenshots/website.jpg" alt="The public website, full page" width="100%"></a>

<table>
<tr>
<td valign="top" width="50%"><b>Log in</b><br><a href="docs/screenshots/login.jpg"><img src="docs/screenshots/login.jpg" alt="Log in"></a></td>
<td valign="top" width="50%"><b>Create an account</b><br><a href="docs/screenshots/signup.jpg"><img src="docs/screenshots/signup.jpg" alt="Create an account"></a></td>
</tr>
</table>

### On a phone

<table>
<tr>
<td valign="top" width="25%"><b>Welcome</b><br><a href="docs/screenshots/phone-welcome.jpg"><img src="docs/screenshots/phone-welcome.jpg" alt="Welcome"></a></td>
<td valign="top" width="25%"><b>Home</b><br><a href="docs/screenshots/phone-home.jpg"><img src="docs/screenshots/phone-home.jpg" alt="Home"></a></td>
<td valign="top" width="25%"><b>Pockets</b><br><a href="docs/screenshots/phone-pockets.jpg"><img src="docs/screenshots/phone-pockets.jpg" alt="Pockets"></a></td>
<td valign="top" width="25%"><b>One pocket</b><br><a href="docs/screenshots/phone-pocket.jpg"><img src="docs/screenshots/phone-pocket.jpg" alt="One pocket"></a></td>
</tr>
<tr>
<td valign="top" width="25%"><b>Pay</b><br><a href="docs/screenshots/phone-pay.jpg"><img src="docs/screenshots/phone-pay.jpg" alt="Pay"></a></td>
<td valign="top" width="25%"><b>Rewards</b><br><a href="docs/screenshots/phone-rewards.jpg"><img src="docs/screenshots/phone-rewards.jpg" alt="Rewards"></a></td>
<td valign="top" width="25%"><b>History</b><br><a href="docs/screenshots/phone-history.jpg"><img src="docs/screenshots/phone-history.jpg" alt="History"></a></td>
<td valign="top" width="25%"><b>Profile</b><br><a href="docs/screenshots/phone-profile.jpg"><img src="docs/screenshots/phone-profile.jpg" alt="Profile"></a></td>
</tr>
</table>

### Other themes

<table>
<tr>
<td valign="top" width="50%"><b>Daylight</b><br><a href="docs/screenshots/home-daylight.jpg"><img src="docs/screenshots/home-daylight.jpg" alt="Daylight"></a></td>
<td valign="top" width="50%"><b>Black</b><br><a href="docs/screenshots/home-black.jpg"><img src="docs/screenshots/home-black.jpg" alt="Black"></a></td>
</tr>
</table>

### Admin

<table>
<tr>
<td valign="top" width="50%"><b>Overview</b><br><a href="docs/screenshots/admin-overview.jpg"><img src="docs/screenshots/admin-overview.jpg" alt="Overview"></a></td>
<td valign="top" width="50%"><b>Users</b><br><a href="docs/screenshots/admin-users.jpg"><img src="docs/screenshots/admin-users.jpg" alt="Users"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>Pockets</b><br><a href="docs/screenshots/admin-pockets.jpg"><img src="docs/screenshots/admin-pockets.jpg" alt="Pockets"></a></td>
<td valign="top" width="50%"><b>Transactions</b><br><a href="docs/screenshots/admin-transactions.jpg"><img src="docs/screenshots/admin-transactions.jpg" alt="Transactions"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>Offers and cashback</b><br><a href="docs/screenshots/admin-offers.jpg"><img src="docs/screenshots/admin-offers.jpg" alt="Offers and cashback"></a></td>
<td valign="top" width="50%"><b>Vouchers</b><br><a href="docs/screenshots/admin-rewards.jpg"><img src="docs/screenshots/admin-rewards.jpg" alt="Vouchers"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>Milestones and coins</b><br><a href="docs/screenshots/admin-coins.jpg"><img src="docs/screenshots/admin-coins.jpg" alt="Milestones and coins"></a></td>
<td valign="top" width="50%"><b>Challenges</b><br><a href="docs/screenshots/admin-challenges.jpg"><img src="docs/screenshots/admin-challenges.jpg" alt="Challenges"></a></td>
</tr>
<tr>
<td valign="top" width="50%"><b>Plans and pricing</b><br><a href="docs/screenshots/admin-plans.jpg"><img src="docs/screenshots/admin-plans.jpg" alt="Plans and pricing"></a></td>
<td valign="top" width="50%"><b>Admin login</b><br><a href="docs/screenshots/admin-login.jpg"><img src="docs/screenshots/admin-login.jpg" alt="Admin login"></a></td>
</tr>
</table>

## How it was made

**Tools:** React, TypeScript, Tailwind CSS, Framer Motion, Lucide icons, TanStack Query, Vite and Postgres.

1. **Rules first.** The money rules were written in the database, so no screen can break them: a wallet always equals its pockets plus Unallocated.
2. **Then every screen,** for customers and for admins, starting from the phone size.
3. **Then the look, from scratch.** The public pages of 18 finance and savings products were studied first, then everything was built around one idea: *save until it's real*. The research and rules are in [DESIGN.md](DESIGN.md).
4. **The pictures were made for this project.** All 15 objects are 3D scenes written in code and rendered twice, once plain and once real. There is no stock art and no brand logo. The renderer is in [`tools/studio`](tools/studio).
5. **Colours were measured.** Text in all three themes meets WCAG AA, the published standard for readable contrast.

The typeface is [Anek Latin](https://github.com/EkType/Anek), by Ek Type in Mumbai, under the SIL Open Font License.

## How it works

```
Browser: React app
   |
   |  calls named database functions only, never writes to a table
   v
Postgres: tables, access rules, and all money and rewards logic
   |
   +-- Browser mode (default): runs inside the visitor's browser
   +-- Supabase mode: runs on your Supabase project
```

The same database files run in both modes. The app uses Supabase when both variables in [`.env.example`](.env.example) are set.

| | Browser mode | Supabase mode |
|---|---|---|
| Setup | none | [follow the guide](docs/supabase.md) |
| Accounts | stay in one browser | work on any device |
| Data kept apart by | the same rules, but the person at the keyboard controls the database | the server |
| Good for | demos and testing | real people signing up |

**Do not give real people accounts in browser mode.** Anyone with developer tools can edit their own copy, including making themselves an admin.

**The rules in the database**
- **Ledger.** Every movement writes balanced entries, and the database rejects a change that would not add up.
- **No duplicates.** Each money action carries a one-time key, so a double tap changes nothing the second time.
- **Milestones.** One reward per pocket per milestone, enforced by the database.
- **Private data.** People can read only their own rows.
- **Admin.** Every admin function checks the caller's role in the database, not just on the screen.

**Tables:** `users`, `profiles`, `wallets`, `savings_goals`, `savings_allocations`, `transactions`, `auto_save_rules`, `subscriptions`, `subscription_plans`, `dreamcoins_ledger`, `rewards`, `reward_redemptions`, `milestone_rules`, `milestone_claims`, `merchant_offers`, `offer_activations`, `cashback_records`, `saving_challenges`, `user_challenges`, `notifications`, `app_settings`

**Where things are**

```
docs                  setup guides and screenshots
supabase/migrations   the database, in three files
supabase/local        browser mode only: a stand-in for Supabase sign-in, and the demo logins
src/lib               types, formatting, session, and the two database connections
src/components        design system and layout
src/features          one folder per product area, including the website and admin
src/assets/objects    the rendered pictures
tools                 the picture renderer and the screenshot script
tests                 database rules, Supabase permissions and colour contrast
e2e                   the app in a real browser
render.yaml           hosting settings for Render
```

## Tests

```
npm run typecheck
npm test
npm run test:e2e
```

- **104 unit tests** cover the money rules, payments, rewards, access, Supabase's permission rules and colour contrast.
- **54 browser tests** go through every workflow. They also check the screens at phone, tablet and desktop sizes for overflow, accessibility problems, alignment and console errors.

`npm run test:e2e` uses Microsoft Edge. [The local guide](docs/local-setup.md#7-run-the-tests) shows how to use Chrome.

## What is not done

- **Supabase has not been run live.** The database files and the app's sign-in, savings, payment and admin flows passed against a local stand-in. Follow the [checks](docs/supabase.md#7-check-that-it-works) on your own project before you share it.
- **Render has not been deployed to.** The settings follow Render's current documentation, and the build works from a clean copy.
- **No CAPTCHA.** Add it to the app before turning it on in Supabase.
- **No real money.** Taking real payments in India would need licensed partners, KYC and a security review. None of that is here.

No licence has been chosen for this code yet, so the usual copyright applies.
