# DreamPocket design

**The idea: save until it's real.** Every pocket holds the thing you are saving for. It starts as a plain one-colour cast. As money goes in, it turns into the real object from the floor up, and spending drains it back. The picture is the progress bar.

Everything else stays quiet so the pictures can carry the page.

## What was studied

In December 2026: CRED, Monzo, Wise, Jupiter, Fi, Jar, Up, N26, Nubank, Bilt, Copilot Money, Qapital, Apple Card, Starling, Mercury, Groww and slice, several public pages each, on desktop and phone, plus the home page only of Robinhood. Revolut, Cash App, Klarna and INDmoney would not open. No accounts were used, and nothing was copied from any of them.

What the strong ones share, and where it appears here:

| They do this | Here |
|---|---|
| Show the thing being saved for, not an icon of saving | 15 rendered objects, for pockets, vouchers, coins and the Plus card |
| Give one surface a shape you would know anywhere | The pocket: nearly square at the mouth, deep and round below |
| Set few words very large | `display` headings in wide Anek Latin |
| Fill whole screens with one owned colour | Emerald, only when a payment succeeds and once on the public site |
| Leave most content out of boxes | Hairline lists on the page itself. Panels are the exception |
| Show working pieces of the product | Pockets on the public site can be filled by dragging |

## Rules

1. **Only pockets are pocket-shaped.** Vouchers are tickets with real notches. Buttons and chips are pills.
2. **The page is neutral.** Colour comes from the pictures. Emerald marks what you can do and what went well.
3. **One filled button per view.**
4. **No small label above a heading, no rows of matching icon cards, no box inside a box, no gradient text.**
5. **Every number that matters is written out.** A picture's level is never the only way to read progress.
6. **Merchants are illustrative.** They get an object from their trade, never a logo.
7. **Demo money is always labelled as demo.**

## Type

Anek Latin, by Ek Type in Mumbai. It is a variable font under the SIL Open Font License, and it draws its own ₹.

| Style | Width | Weight | For |
|---|---|---|---|
| `display` | 118% | 680 | Page titles and money |
| `title` | 112% | 640 | Section and card titles |
| body | 100% | 400 to 600 | Everything else |

Amounts that change use `tnum`, so digits keep their place.

## Colour

Roles live at the top of [src/index.css](src/index.css). There are three app themes, Midnight (the brand palette, default), Black and Daylight, plus `flood`, the full emerald field. Any part of a page can wear a theme with `data-theme`.

Two changes to the original palette, both for legibility: secondary text is `#AFBCCB` instead of `#A0ADBD`, and in Daylight emerald text and marks are darker, because `#20C997` is too pale on white.

Text is held to WCAG AA and to APCA by [tests/colors.test.ts](tests/colors.test.ts). Text printed on pictures is measured on the pictures by [e2e/pictures.spec.ts](e2e/pictures.spec.ts).

## Pictures

[src/lib/objects.ts](src/lib/objects.ts) lists every object. Each is rendered twice from the same camera, so the two line up exactly:

- `cast` and `real`: 960 × 1200, with `-m` copies at 640 × 800 and square `-s` thumbnails
- `back`: a mask of the backdrop, used to tint a pocket to another theme colour

[src/components/brand/Picture.tsx](src/components/brand/Picture.tsx) lays one over the other. A single CSS number, `--level`, moves the picture, its line and its label together. `floor` and `top` say where the object starts and ends in the frame, so 50% saved uncovers half of the object, not half of the picture.

### Adding an object

The renderer is in [tools/studio](tools/studio). It needs a graphics card, plus Python with Pillow and numpy.

1. Describe the object in `tools/studio/scenes.mjs`, next to the others.
2. Render it: `node tools/studio/render.mjs renders 1200 480 real,cast,mask <name>`
3. Export it: `python tools/studio/export.py renders src/assets/objects <name>`
4. Paste the line it prints into `src/lib/objects.ts`, and add a `--hue-<name>` to the dark and the Daylight colours in `src/index.css`.

## Motion

A pocket fills once when its page opens, and again whenever its balance changes. On the public site, the payment section drains as you scroll. Nothing else moves unless you touch it, apart from page fades. With reduced motion switched on, changes are immediate.
