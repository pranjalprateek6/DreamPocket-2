# Put DreamPocket online with Render

DreamPocket builds to plain files, so it runs as a Render **Static Site**. Those are free, include HTTPS, and update each time you push to GitHub. They count towards your workspace's monthly bandwidth and build minutes.

You can publish it before setting up Supabase. Each visitor then gets their own demo, saved in their own browser. Connect Supabase before real people create accounts.

These steps follow Render's documentation as of December 2026. The build command has been run from a clean copy of this repository, but the site has not been deployed to Render yet.

## Before you start

- A [Render](https://dashboard.render.com/register) account.
- This repository on GitHub. It can stay private: when Render asks, give it access to this repository.

Then choose **one** way: the Blueprint in step 1, or by hand in step 2.

## 1. The quick way: Blueprint

[`render.yaml`](../render.yaml) already holds every setting.

1. In the Render Dashboard, choose **New > Blueprint**.
2. Connect this repository.
3. Give the Blueprint a name, check that it lists one static site called `dreampocket`, and apply it.
4. When the build finishes, open the `onrender.com` address Render shows.

Go to step 3.

## 2. By hand

1. Choose **New > Static Site** and connect this repository.
2. Fill in:

   | Setting | Value |
   |---|---|
   | Branch | `main` |
   | Root Directory | leave empty |
   | Build Command | `npm ci --include=dev && npm run build` |
   | Publish Directory | `dist` |

3. Under **Environment Variables**, add `SKIP_INSTALL_DEPS` with the value `true`, because the build command installs everything itself.
4. Create the site.
5. Open **Redirects/Rewrites** and add this rule. Without it, refreshing a page such as `/pockets` shows "Not Found":

   | Source | Destination | Action |
   |---|---|---|
   | `/*` | `/index.html` | Rewrite |

6. Optional: under **Headers**, copy the four entries from `render.yaml`.

The Node version comes from the `.node-version` file, so there is nothing to set.

## 3. Check the site

- [ ] The home page loads and **Explore Demo** opens the app.
- [ ] Open Pockets and refresh. It stays on Pockets.
- [ ] Add money and refresh. The new balance is still there.
- [ ] Open it on a phone.

## 4. Connect Supabase

1. Set up the project with [supabase.md](supabase.md).
2. On Render, open the site's **Environment** page and add both:

   | Key | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | your project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | the key that starts with `sb_publishable_` |

3. Save and deploy again. The values are built into the site, so they do nothing until a new build finishes.
4. In Supabase, set the **Site URL** to your Render address, and add that address and `/reset-password` on it to the **Redirect URLs**.
5. Go through the [checks in the Supabase guide](supabase.md#7-check-that-it-works).

Never add a Supabase secret or `service_role` key here. Visitors can read everything in a static site.

Once Supabase is connected, the logins listed in the README stop working on the live site. They exist only in browser mode.

## 5. Use your own domain

1. Open the site's **Settings > Custom Domains** and add your domain.
2. Create the DNS records Render shows, at the company where you bought the domain.
3. When it is verified, add the new address to Supabase's Site URL and Redirect URLs too.

## Updating the site

Push to `main` and Render builds and publishes it. If a build fails, the previous version stays online. To go back to an earlier version, use **Rollback** on that deploy.

## If something goes wrong

| What you see | Cause and fix |
|---|---|
| "Not Found" when you refresh a page | The rewrite rule is missing. See step 2.5. |
| The build says the Node version is unsupported | A `NODE_VERSION` variable is overriding `.node-version`. Remove it. |
| `vite: not found` or `tsc: not found` | The build skipped the development packages. Use the build command above, with `--include=dev`. |
| Supabase is set but the demo is still local | Both variables must be set, then the site rebuilt. |
| Blank page after a deploy | Reload once. If it stays blank, check that the Publish Directory is `dist`. |

## Other hosts

Any static host works, including Netlify, Vercel, Cloudflare Pages and GitHub Pages with a custom domain. Use the same build command and `dist`, send unknown paths to `index.html`, and serve it over HTTPS.

## Render documentation

[Static sites](https://render.com/docs/static-sites) · [Blueprints](https://render.com/docs/blueprint-spec) · [Rewrites](https://render.com/docs/redirects-rewrites) · [Node version](https://render.com/docs/node-version) · [Free plan](https://render.com/docs/free)
