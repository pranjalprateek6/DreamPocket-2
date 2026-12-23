# Run DreamPocket on your computer

You do not need a server, a database or any account.

## 1. Install what you need

- [Node.js](https://nodejs.org/) 22.22 or later, or any version 24. Check with `node --version`.
- [Git](https://git-scm.com/downloads).
- Microsoft Edge or Google Chrome, only if you want to run the browser tests.

## 2. Get the code

```
git clone https://github.com/pranjalprateek6/DreamPocket-2.git
cd DreamPocket-2
npm ci
```

`npm ci` installs the exact versions this project was tested with.

## 3. Start it

```
npm run dev
```

Open http://localhost:5173 and choose **Explore Demo**. To stop it, press Ctrl+C in the terminal.

The first load takes a few seconds while the browser sets up its own copy of the database. Later loads are quicker.

## 4. Sign in

| Account | Email | Password | Where |
|---|---|---|---|
| Demo customer | `demo@dreampocket.test` | `DemoPocket#2026` | `/login`, or just choose **Explore Demo** |
| Demo admin | `admin@dreampocket.test` | `AdminPocket#2026` | `/admin/login` |

These exist only in the copy of the database in your browser. You can also create your own account at `/signup`. It stays on that computer, in that browser.

## 5. Things to try

1. **Home:** add ₹1,000. The balance goes from ₹10,000 to ₹11,000.
2. **Goa Trip:** save ₹500 from Unallocated. The pocket goes from ₹3,000 to ₹3,500.
3. **Pay:** choose Gaming Store, enter ₹2,000 and pay from PS5. PS5 drops to ₹3,000, the others stay the same, and ₹100 demo cashback is pending.
4. **Pay again:** in the confirmation window choose **Stays pending** or **Fails**. No money leaves the pocket.
5. **History:** open the successful payment and refund it. The money goes back to PS5.
6. **Rewards:** claim a voucher and use its code.
7. **Membership:** the demo is on the Free plan, so new pockets are blocked. Upgrade to Plus and create one.
8. **Admin:** sign in at `/admin/login` and change the Plus price or a cashback percentage.

**Profile > Reset demo data** puts the demo account back to the start. **Admin > Overview > Restore defaults** does the same for prices, offers and rewards.

## 6. Check the production version

```
npm run build
npm run preview
```

Open the address it prints. This is the same build that a host such as Render serves.

## 7. Run the tests

| Command | What it checks | Needs |
|---|---|---|
| `npm run typecheck` | types | nothing else |
| `npm test` | database rules, money, rewards, access, Supabase permissions, colour contrast | nothing else |
| `npm run test:e2e` | every workflow and screen in a real browser | Edge installed |

To use Chrome for the browser tests, set `E2E_CHANNEL` first. In PowerShell:

```powershell
$env:E2E_CHANNEL = 'chrome'
npm run test:e2e
```

On macOS or Linux:

```bash
E2E_CHANNEL=chrome npm run test:e2e
```

To retake the pictures in the README, keep `npm run dev` running and run `npm run screenshots` in a second terminal.

## 8. Use Supabase from your computer

Follow [supabase.md](supabase.md), then copy `.env.example` to `.env.local`, fill in both values and restart `npm run dev`. To go back to browser mode, delete `.env.local` and restart.

## If something goes wrong

| What you see | What to do |
|---|---|
| `Unsupported engine`, or the build fails at once | Update Node to 22.22 or later, or 24. |
| Port 5173 is already in use | Vite picks the next free port. Open the address it prints. |
| Old data after the database files change | The browser keeps its copy. Clear the site's data in the browser and reload. |
| The browser tests check an old version | Something is still running on port 4173. Stop it and run them again. |
| The demo looks empty or stuck in a private window | Some private modes block the storage the app needs. Use a normal window. |
